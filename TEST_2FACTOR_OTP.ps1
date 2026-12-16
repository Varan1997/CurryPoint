# ═══════════════════════════════════════════════════════════════════════════════
# 2Factor.in OTP Integration Test Script
# Purpose: Automated testing of OTP send & verify flow with 2Factor.in
# Usage: ./TEST_2FACTOR_OTP.ps1
# ═══════════════════════════════════════════════════════════════════════════════

$BACKEND_URL = "http://localhost:5000/api/auth"
$TEST_MOBILE = "9876543210"
$TEST_NAME = "Test Customer"
$TEST_LAT = 17.3850
$TEST_LNG = 78.4867

# Color codes for output
$RED = "`e[31m"
$GREEN = "`e[32m"
$YELLOW = "`e[33m"
$BLUE = "`e[34m"
$RESET = "`e[0m"

Write-Host "$BLUE═══════════════════════════════════════════════════════════════════════════════$RESET"
Write-Host "$BLUE2Factor.in OTP Integration Test Script$RESET"
Write-Host "$BLUE═══════════════════════════════════════════════════════════════════════════════$RESET`n"

# Function to print section headers
function Print-Section {
    param([string]$Title)
    Write-Host "`n$YELLOW━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━$RESET"
    Write-Host "$YELLOW$Title$RESET"
    Write-Host "$YELLOW━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━$RESET"
}

# Function to check server health
function Check-Server {
    Print-Section "1. CHECKING BACKEND SERVER"
    
    try {
        $response = Invoke-WebRequest -Uri "http://localhost:5000/health" -Method GET -TimeoutSec 3 -ErrorAction SilentlyContinue
        if ($response.StatusCode -eq 200) {
            Write-Host "$GREEN✓ Backend is running on port 5000$RESET"
            return $true
        }
    } catch {
        Write-Host "$RED✗ Backend not running. Start it with: npm run dev$RESET"
        return $false
    }
}

# Function to send OTP
function Send-OTP {
    Print-Section "2. SENDING OTP"
    
    $payload = @{
        mobile = $TEST_MOBILE
    } | ConvertTo-Json
    
    Write-Host "Mobile: $BLUE$TEST_MOBILE$RESET"
    Write-Host "Endpoint: $BLUE$BACKEND_URL/customer/send-otp$RESET`n"
    
    try {
        $response = Invoke-WebRequest `
            -Uri "$BACKEND_URL/customer/send-otp" `
            -Method POST `
            -Headers @{"Content-Type" = "application/json"} `
            -Body $payload `
            -TimeoutSec 10
        
        $data = $response.Content | ConvertFrom-Json
        
        if ($response.StatusCode -eq 200 -and $data.status -eq "success") {
            Write-Host "$GREEN✓ OTP sent successfully$RESET"
            Write-Host "Response: $(($data | ConvertTo-Json -Compress) | Out-String)"
            Write-Host "$YELLOW⚠ Check backend console for OTP (dev mode: [DEV] OTP for $TEST_MOBILE: XXXXXX)$RESET"
            return $true
        } else {
            Write-Host "$RED✗ Failed to send OTP$RESET"
            Write-Host "Response: $(($data | ConvertTo-Json) | Out-String)"
            return $false
        }
    } catch {
        Write-Host "$RED✗ Error sending OTP: $($_.Exception.Message)$RESET"
        return $false
    }
}

# Function to verify OTP
function Verify-OTP {
    param([string]$OTP)
    
    Print-Section "3. VERIFYING OTP"
    
    if (-not $OTP) {
        Write-Host "$RED✗ OTP not provided. Enter OTP from backend console:$RESET"
        $OTP = Read-Host "Enter OTP"
    }
    
    $payload = @{
        mobile = $TEST_MOBILE
        otp = $OTP
        name = $TEST_NAME
        pinCode = "500001"
        latitude = $TEST_LAT
        longitude = $TEST_LNG
    } | ConvertTo-Json
    
    Write-Host "Mobile: $BLUE$TEST_MOBILE$RESET"
    Write-Host "OTP: $BLUE$OTP$RESET"
    Write-Host "Name: $BLUE$TEST_NAME$RESET"
    Write-Host "Location: $BLUE$TEST_LAT, $TEST_LNG$RESET"
    Write-Host "Endpoint: $BLUE$BACKEND_URL/customer/verify-otp$RESET`n"
    
    try {
        $response = Invoke-WebRequest `
            -Uri "$BACKEND_URL/customer/verify-otp" `
            -Method POST `
            -Headers @{"Content-Type" = "application/json"} `
            -Body $payload `
            -TimeoutSec 10
        
        $data = $response.Content | ConvertFrom-Json
        
        if ($response.StatusCode -eq 200 -and $data.status -eq "success") {
            Write-Host "$GREEN✓ OTP verified successfully$RESET"
            Write-Host "`n$BLUE─── Customer Details ───$RESET"
            Write-Host "Name: $BLUE$($data.data.customer.name)$RESET"
            Write-Host "Mobile: $BLUE$($data.data.customer.mobile)$RESET"
            Write-Host "Is New User: $BLUE$($data.data.isNewUser)$RESET"
            Write-Host "Is Eligible: $BLUE$($data.data.isEligible)$RESET"
            
            if ($data.data.businessUnit) {
                Write-Host "Business Unit: $BLUE$($data.data.businessUnit)$RESET"
            }
            
            Write-Host "`n$BLUE─── Tokens ───$RESET"
            Write-Host "Access Token: $BLUE$($data.data.accessToken.Substring(0, 50))...$RESET"
            Write-Host "Refresh Token: $BLUE$($data.data.refreshToken.Substring(0, 50))...$RESET"
            
            Write-Host "`n$BLUE─── Message ───$RESET"
            Write-Host "$GREEN$($data.message)$RESET"
            
            return $true
        } else {
            Write-Host "$RED✗ Failed to verify OTP$RESET"
            Write-Host "Response: $(($data | ConvertTo-Json) | Out-String)"
            return $false
        }
    } catch {
        Write-Host "$RED✗ Error verifying OTP: $($_.Exception.Message)$RESET"
        if ($_.Exception -match "400") {
            Write-Host "$YELLOW⚠ Common causes: Invalid OTP, expired OTP, location outside service area$RESET"
        }
        return $false
    }
}

# Main test flow
function Run-Tests {
    # Check server
    if (-not (Check-Server)) {
        Write-Host "`n$RED❌ Tests aborted: Backend not running$RESET"
        exit 1
    }
    
    # Send OTP
    if (-not (Send-OTP)) {
        Write-Host "`n$RED❌ Tests aborted: Failed to send OTP$RESET"
        exit 1
    }
    
    # Pause for user to get OTP from console
    Write-Host "`n$YELLOW⏱ Waiting for user input...$RESET"
    Write-Host "$YELLOW📱 Look at the backend console for OTP. Example: [DEV] OTP for 9876543210: 123456$RESET`n"
    
    $userOTP = Read-Host "Paste the OTP from console"
    
    if (-not $userOTP) {
        Write-Host "$RED✗ No OTP provided$RESET"
        exit 1
    }
    
    # Verify OTP
    if (Verify-OTP -OTP $userOTP) {
        Write-Host "`n$GREEN✓ All tests passed!$RESET"
        Print-Section "✅ TEST SUMMARY"
        Write-Host "✓ Backend running"
        Write-Host "✓ OTP sent successfully"
        Write-Host "✓ OTP verified successfully"
        Write-Host "✓ Customer registered/logged in"
        Write-Host "✓ Tokens issued"
    } else {
        Write-Host "`n$RED❌ Test failed: OTP verification error$RESET"
        exit 1
    }
}

# Run automated tests
function Run-Automated-Tests {
    Print-Section "AUTOMATED TESTS (without user input)"
    
    if (-not (Check-Server)) {
        Write-Host "$RED✗ Backend not running$RESET"
        return
    }
    
    # Test 1: Valid OTP send
    Write-Host "`n$BLUE[TEST 1] Send OTP to new mobile$RESET"
    Send-OTP | Out-Null
    
    # Test 2: Check rate limiting (5 OTPs per minute)
    Write-Host "`n$BLUE[TEST 2] Rate limiting (5th request should succeed, 6th should fail)$RESET"
    for ($i = 1; $i -le 6; $i++) {
        $testMobile = "987654321$i"
        try {
            $response = Invoke-WebRequest `
                -Uri "$BACKEND_URL/customer/send-otp" `
                -Method POST `
                -Headers @{"Content-Type" = "application/json"} `
                -Body (@{mobile = $testMobile} | ConvertTo-Json) `
                -TimeoutSec 5 `
                -ErrorAction SilentlyContinue
            
            if ($response.StatusCode -eq 200) {
                Write-Host "$GREEN✓ Request $i: Success$RESET"
            } else {
                Write-Host "$YELLOW⚠ Request $i: Rate limited$RESET"
            }
        } catch {
            Write-Host "$YELLOW⚠ Request $i: Rate limited or error$RESET"
        }
    }
    
    # Test 3: Invalid mobile format
    Write-Host "`n$BLUE[TEST 3] Invalid mobile (should handle gracefully)$RESET"
    try {
        $response = Invoke-WebRequest `
            -Uri "$BACKEND_URL/customer/send-otp" `
            -Method POST `
            -Headers @{"Content-Type" = "application/json"} `
            -Body (@{mobile = ""} | ConvertTo-Json) `
            -TimeoutSec 5 `
            -ErrorAction SilentlyContinue
        Write-Host "$YELLOW⚠ Empty mobile: Status $($response.StatusCode)$RESET"
    } catch {
        Write-Host "$YELLOW⚠ Empty mobile: Error (expected)$RESET"
    }
}

# Display menu
function Show-Menu {
    Write-Host "`n$BLUE┌─────────────────────────────────────────────┐$RESET"
    Write-Host "$BLUE│ Select test mode:                           │$RESET"
    Write-Host "$BLUE├─────────────────────────────────────────────┤$RESET"
    Write-Host "$BLUE│ 1. Full Test (Send OTP → Verify OTP)        │$RESET"
    Write-Host "$BLUE│ 2. Send OTP Only                            │$RESET"
    Write-Host "$BLUE│ 3. Verify OTP Only (manual)                 │$RESET"
    Write-Host "$BLUE│ 4. Automated Tests (rate limit, validation)  │$RESET"
    Write-Host "$BLUE│ 5. Exit                                     │$RESET"
    Write-Host "$BLUE└─────────────────────────────────────────────┘$RESET`n"
}

# Main loop
$choice = ""
while ($choice -ne "5") {
    Show-Menu
    $choice = Read-Host "Enter choice (1-5)"
    
    switch ($choice) {
        "1" {
            Run-Tests
        }
        "2" {
            if (Check-Server) {
                Send-OTP
            }
        }
        "3" {
            Verify-OTP
        }
        "4" {
            Run-Automated-Tests
        }
        "5" {
            Write-Host "$GREEN✓ Exiting$RESET`n"
        }
        default {
            Write-Host "$RED✗ Invalid choice. Please enter 1-5.$RESET"
        }
    }
}

Write-Host "$BLUE═══════════════════════════════════════════════════════════════════════════════$RESET"
Write-Host "$GREEN✓ Testing complete!$RESET"
Write-Host "$BLUE═══════════════════════════════════════════════════════════════════════════════$RESET`n"
