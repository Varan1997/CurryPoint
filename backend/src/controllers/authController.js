const User = require('../models/User');
const Customer = require('../models/Customer');
const DeliveryPartner = require('../models/DeliveryPartner');
const ServiceArea = require('../models/ServiceArea');
const BusinessUnit = require('../models/BusinessUnit');
const Wallet = require('../models/Wallet');
const { generateAccessToken, generateRefreshToken, verifyRefreshToken } = require('../utils/jwtUtils');
const { generateOTP, storeOTP, verifyOTP, sendOTP } = require('../utils/otpUtils');
const { isPointInRadius, isPointInPolygon } = require('../utils/geoUtils');
const { success, error } = require('../utils/apiResponse');
const { ROLES } = require('../config/constants');

// First enabled service area that contains the given point (radius or polygon).
const findMatchingBU = async (lat, lng) => {
  const areas = await ServiceArea.find({ isEnabled: true }).populate('businessUnit');
  for (const area of areas) {
    if (!area.businessUnit || !area.businessUnit.isEnabled) continue;
    if (area.type === 'radius' && area.center?.coordinates && area.radiusMeters) {
      const [aLng, aLat] = area.center.coordinates;
      if (isPointInRadius(lat, lng, aLat, aLng, area.radiusMeters)) return area.businessUnit;
    } else if (area.type === 'polygon' && area.polygon?.length > 0) {
      if (isPointInPolygon(lat, lng, area.polygon)) return area.businessUnit;
    }
  }
  return null;
};

// â”€â”€â”€ Customer: Send OTP â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
exports.sendOTP = async (req, res) => {
  try {
    const { mobile } = req.body;
    if (!mobile) return error(res, 'Mobile number is required', 400);

    const otp = generateOTP();
    console.log(otp,'otp')
    await sendOTP(mobile, otp); // stores local OTP in dev; uses 2Factor AUTOGEN in prod when key is set

    // Hint for client UX only (do not trust for auth). Existing eligible customers can login with OTP only.
    const customer = await Customer.findOne({ mobile }).select('isEligible registeredBU name');
    return success(res, {
      isExistingCustomer: !!customer,
      isEligible: !!customer?.isEligible,
      hasProfile: !!(customer?.name && customer?.registeredBU),
    }, 'OTP sent successfully');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// â”€â”€â”€ Customer: Verify OTP + Register or Login â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
exports.verifyOTPAndRegister = async (req, res) => {
  try {
    const { mobile, otp, name, pinCode, latitude, longitude, addressLine, houseNumber, landmark, formattedAddress } = req.body;

    // Validate OTP (verifyOTP is async â€” 2Factor uses a network call)
    const result = await verifyOTP(mobile, otp);
    if (!result.valid) return error(res, result.reason || 'Invalid OTP', 400);

    // Find existing user/customer
    let user = await User.findOne({ mobile, role: ROLES.CUSTOMER });
    let customer = await Customer.findOne({ mobile });
    const isNewUser = !user || !customer;

    // Existing eligible customer: allow direct login with OTP only (no name/address re-entry).
    if (!isNewUser && customer?.isEligible) {
      // Ensure linked user exists/active.
      if (!user) {
        user = await User.create({ role: ROLES.CUSTOMER, mobile, isActive: true });
        customer.userId = user._id;
        await customer.save();
      }
    } else if (isNewUser) {
      if (!name || name.trim().length < 2) {
        return error(res, 'Name is required for new registration', 400);
      }
      const lat = parseFloat(latitude);
      const lng = parseFloat(longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        return error(res, 'Current location is required. Please allow location access.', 400);
      }

      const matchedBU = await findMatchingBU(lat, lng);
      if (!matchedBU) {
        return success(res, {
          isEligible: false, isNewUser: true, businessUnit: null, mobile,
        }, 'Service not available in this area', 200);
      }

      if (!user) user = await User.create({ role: ROLES.CUSTOMER, mobile, isActive: true });
      customer = await Customer.create({
        userId: user._id,
        name: name.trim(),
        mobile,
        pinCode,
        addressLine: typeof addressLine === 'string' ? addressLine.trim() : '',
        houseNumber: typeof houseNumber === 'string' ? houseNumber.trim() : '',
        landmark: typeof landmark === 'string' ? landmark.trim() : '',
        formattedAddress: typeof formattedAddress === 'string' ? formattedAddress.trim() : '',
        registeredLocation: { type: 'Point', coordinates: [lng, lat] },
        registeredBU: matchedBU._id,
        isEligible: true,
      });
    } else if (!customer.isEligible) {
      // Existing but not yet eligible: promote only if current GPS is inside a service area.
      const lat = parseFloat(latitude);
      const lng = parseFloat(longitude);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        const matchedBU = await findMatchingBU(lat, lng);
        if (matchedBU) {
          customer.registeredLocation = { type: 'Point', coordinates: [lng, lat] };
          customer.registeredBU = matchedBU._id;
          customer.isEligible = true;
          if (typeof addressLine === 'string' && addressLine.trim()) customer.addressLine = addressLine.trim();
          if (typeof houseNumber === 'string' && houseNumber.trim()) customer.houseNumber = houseNumber.trim();
          if (typeof landmark === 'string' && landmark.trim()) customer.landmark = landmark.trim();
          if (typeof formattedAddress === 'string' && formattedAddress.trim()) customer.formattedAddress = formattedAddress.trim();
          if (typeof pinCode === 'string' && pinCode.trim()) customer.pinCode = pinCode.trim();
          if (typeof name === 'string' && name.trim().length >= 2) customer.name = name.trim();
          const hasAddress = Array.isArray(customer.addresses) && customer.addresses.length > 0;
          if (!hasAddress) {
            customer.addresses = [{
              label: 'Home',
              addressLine: customer.addressLine || '',
              houseNumber: customer.houseNumber || '',
              landmark: customer.landmark || '',
              formattedAddress: customer.formattedAddress || '',
              pinCode: customer.pinCode || '',
              location: { type: 'Point', coordinates: [lng, lat] },
              businessUnit: matchedBU._id,
              isDefault: true,
            }];
          }
          await customer.save();
        }
      }
      if (!customer.isEligible) {
        // Never issue a session to an ineligible customer â€” it causes a relaunch loop.
        return success(res, {
          isEligible: false, isNewUser: false, businessUnit: null, mobile,
        }, 'Service not available in this area', 200);
      }
    }

    const accessToken = generateAccessToken({ userId: user._id, role: user.role });
    const refreshToken = generateRefreshToken({ userId: user._id, role: user.role });

    user.refreshTokens.push({ token: refreshToken });
    // Keep only last 5 refresh tokens
    if (user.refreshTokens.length > 5) user.refreshTokens = user.refreshTokens.slice(-5);
    await user.save();

    return success(res, {
      accessToken,
      refreshToken,
      customer,
      isNewUser,
      isEligible: !!customer?.isEligible,
      businessUnit: customer?.registeredBU || null,
    }, isNewUser ? 'Registration successful' : (customer?.isEligible ? 'Login successful' : 'Service not available in this area'));
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// â”€â”€â”€ Partner: Send OTP â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
exports.partnerSendOTP = async (req, res) => {
  try {
    const { mobile } = req.body;
    if (!mobile) return error(res, 'Mobile number is required', 400);

    // Partner must be created by admin first
    const user = await User.findOne({ mobile, role: ROLES.PARTNER });
    if (!user) {
      return error(res, 'Partner account not found. Please contact admin for registration.', 404);
    }

    const otp = generateOTP();
    console.log(`[Partner OTP] Mobile: ${mobile}, OTP: ${otp}`);
    await sendOTP(mobile, otp); // stores local OTP in dev; uses 2Factor AUTOGEN in prod when key is set

    return success(res, {}, 'OTP sent successfully');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// â”€â”€â”€ Partner: Verify OTP + Complete Registration (2FA) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
exports.partnerVerifyOTP = async (req, res) => {
  try {
    const { mobile, otp } = req.body;
    if (!mobile || !otp) return error(res, 'Mobile and OTP required', 400);

    // Validate OTP
    console.log(`[Partner Verify] Attempting to verify OTP for ${mobile}`);
    const result = await verifyOTP(mobile, otp);
    
    if (!result.valid) {
      console.log(`[Partner Verify] OTP verification failed: ${result.reason}`);
      return error(res, result.reason || 'Invalid OTP', 400);
    }

    console.log(`[Partner Verify] OTP verified successfully for ${mobile}`);

    // Find user (should be inactive)
    let user = await User.findOne({ mobile, role: ROLES.PARTNER });
    
    if (!user) {
      console.log(`[Partner Verify] Partner user not found for ${mobile}`);
      return error(res, 'Partner account not found. Please contact admin for registration.', 404);
    }

    // Check if OTP verification is for initial 2FA registration
    const partner = await DeliveryPartner.findOne({ userId: user._id }).populate('businessUnit');
    if (!partner) {
      console.log(`[Partner Verify] Partner profile not found for user ${user._id}`);
      return error(res, 'Partner profile not found', 404);
    }

    // Activate account after OTP verification
    user.isActive = true;
    user.otpCode = null;
    user.otpExpiry = null;
    // Set a default password after OTP verification (partner can change it later)
    const defaultPassword = Math.random().toString(36).slice(-8);
    user.passwordHash = defaultPassword;
    await user.save();

    partner.isActive = true;
    partner.verificationStatus = 'verified';
    await partner.save();

    console.log(`[Partner Verify] Account activated for ${mobile}`);

    const accessToken = generateAccessToken({ userId: user._id, role: user.role });
    const refreshToken = generateRefreshToken({ userId: user._id, role: user.role });

    user.refreshTokens.push({ token: refreshToken });
    if (user.refreshTokens.length > 5) user.refreshTokens = user.refreshTokens.slice(-5);
    await user.save();

    return success(res, { 
      accessToken, 
      refreshToken, 
      partner,
      message: 'OTP verified successfully. Partner account activated. You are now logged in.'
    });
  } catch (err) {
    console.error(`[Partner Verify] Error:`, err.message);
    return error(res, err.message, 500);
  }
};

// â”€â”€â”€ Partner: Login â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
exports.partnerLogin = async (req, res) => {
  try {
    const { mobile, password } = req.body;
    if (!mobile || !password) return error(res, 'Mobile and password required', 400);

    const user = await User.findOne({ mobile, role: ROLES.PARTNER });
    if (!user) return error(res, 'Invalid credentials', 401);
    if (!user.isActive) return error(res, 'Account deactivated. Contact Admin.', 401);

    const isMatch = await user.comparePassword(password);
    if (!isMatch) return error(res, 'Invalid credentials', 401);

    const partner = await DeliveryPartner.findOne({ userId: user._id }).populate('businessUnit');
    if (!partner) return error(res, 'Partner profile not found', 404);

    const accessToken = generateAccessToken({ userId: user._id, role: user.role });
    const refreshToken = generateRefreshToken({ userId: user._id, role: user.role });

    user.refreshTokens.push({ token: refreshToken });
    if (user.refreshTokens.length > 5) user.refreshTokens = user.refreshTokens.slice(-5);
    await user.save();

    return success(res, { accessToken, refreshToken, partner });
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// â”€â”€â”€ Admin: Login â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
exports.adminLogin = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return error(res, 'Email and password required', 400);

    const user = await User.findOne({ email, role: ROLES.ADMIN });
    if (!user) return error(res, 'Invalid credentials', 401);
    if (!user.isActive) return error(res, 'Account deactivated', 401);

    const isMatch = await user.comparePassword(password);
    if (!isMatch) return error(res, 'Invalid credentials', 401);

    const accessToken = generateAccessToken({ userId: user._id, role: user.role });
    const refreshToken = generateRefreshToken({ userId: user._id, role: user.role });

    user.refreshTokens.push({ token: refreshToken });
    if (user.refreshTokens.length > 5) user.refreshTokens = user.refreshTokens.slice(-5);
    await user.save();

    return success(res, { accessToken, refreshToken });
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// â”€â”€â”€ Refresh Token â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
exports.refreshToken = async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return error(res, 'Refresh token required', 400);

    const decoded = verifyRefreshToken(refreshToken);
    const user = await User.findById(decoded.userId);
    if (!user || !user.isActive) return error(res, 'Invalid refresh token', 401);

    const tokenRecord = user.refreshTokens.find((t) => t.token === refreshToken);
    if (!tokenRecord) return error(res, 'Refresh token revoked', 401);

    // Rotate: remove old, add new
    user.refreshTokens = user.refreshTokens.filter((t) => t.token !== refreshToken);
    const newAccessToken = generateAccessToken({ userId: user._id, role: user.role });
    const newRefreshToken = generateRefreshToken({ userId: user._id, role: user.role });
    user.refreshTokens.push({ token: newRefreshToken });
    if (user.refreshTokens.length > 5) user.refreshTokens = user.refreshTokens.slice(-5);
    await user.save();

    return success(res, { accessToken: newAccessToken, refreshToken: newRefreshToken });
  } catch (err) {
    return error(res, 'Invalid or expired refresh token', 401);
  }
};

// â”€â”€â”€ Logout â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
exports.logout = async (req, res) => {
  try {
    const { refreshToken } = req.body;
    const user = await User.findById(req.user._id);
    if (user && refreshToken) {
      user.refreshTokens = user.refreshTokens.filter((t) => t.token !== refreshToken);
      await user.save();
    }
    return success(res, {}, 'Logged out successfully');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

