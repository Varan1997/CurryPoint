import React from 'react';
import { NavigationContainer, DefaultTheme, DarkTheme, useNavigationState } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { navigationRef } from './navigationRef';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSelector } from 'react-redux';
import { View, Text, StyleSheet, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../utils/theme';

// Screens
import SplashScreen          from '../screens/Splash';
import OnboardingScreen      from '../screens/Onboarding';
import RegisterScreen        from '../screens/Auth/RegisterScreen';
import OTPScreen             from '../screens/Auth/OTPScreen';
import LocationSetupScreen   from '../screens/Auth/LocationSetupScreen';
import AddressDetailsScreen  from '../screens/Auth/AddressDetailsScreen';
import LocationVerification  from '../screens/Auth/LocationVerification';
import HomeScreen            from '../screens/Home';
import MenuScreen            from '../screens/Menu';
import CartScreen            from '../screens/Cart';
import CheckoutScreen        from '../screens/Checkout';
import PaymentScreen         from '../screens/Payment';
import OrderConfirmation     from '../screens/OrderConfirmation';
import OrderTracking         from '../screens/OrderTracking';
import OrderHistory          from '../screens/OrderHistory';
import NotificationsScreen   from '../screens/Notifications';
import ProfileScreen         from '../screens/Profile';
import SupportScreen         from '../screens/Support';
import IncomingCallScreen    from '../screens/IncomingCall';

const Stack = createNativeStackNavigator();
const Tab   = createBottomTabNavigator();

function MainTabs() {
  const cartCount = useSelector((s) => s.cart.items.reduce((n, i) => n + i.quantity, 0));
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor:   colors.primary,
        tabBarInactiveTintColor: colors.textLight,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          backgroundColor: colors.tabBar,
          borderTopColor: colors.tabBorder,
          borderTopWidth: 1,
          height: Platform.OS === 'ios' ? 88 : 58 + insets.bottom,
          paddingBottom: Platform.OS === 'ios' ? 24 : Math.max(insets.bottom, 8),
          paddingTop: 8,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '800' },
        tabBarIcon: ({ focused, color }) => {
          const icons = {
            Home:    focused ? 'home'          : 'home-outline',
            Menu:    focused ? 'restaurant'    : 'restaurant-outline',
            Orders:  focused ? 'receipt'       : 'receipt-outline',
          };
          if (route.name === 'Cart') {
            return (
              <View>
                <Ionicons name={focused ? 'cart' : 'cart-outline'} size={22} color={color} />
                {cartCount > 0 && (
                  <View style={[styles.badge, { backgroundColor: colors.primary, borderColor: colors.tabBar }]}>
                    <Text style={styles.badgeText}>{cartCount > 9 ? '9+' : cartCount}</Text>
                  </View>
                )}
              </View>
            );
          }
          return <Ionicons name={icons[route.name] || 'ellipse-outline'} size={22} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Home"   component={HomeScreen} />
      <Tab.Screen name="Menu"   component={MenuScreen} />
      <Tab.Screen name="Cart"   component={CartScreen} />
      <Tab.Screen name="Orders" component={OrderHistory} />
    </Tab.Navigator>
  );
}

function ThemedStatusBar() {
  const routeName = useNavigationState((s) => s?.routes?.[s.index]?.name);
  const darkHero = routeName === 'Register' || routeName === 'IncomingCall' || routeName === 'Onboarding';
  return <StatusBar style={darkHero ? 'light' : 'dark'} translucent backgroundColor="transparent" />;
}

export default function AppNavigator() {
  const { colors, isDark } = useTheme();
  const navTheme = {
    ...(isDark ? DarkTheme : DefaultTheme),
    colors: {
      ...(isDark ? DarkTheme.colors : DefaultTheme.colors),
      background: colors.background,
      card: colors.surface,
      text: colors.text,
      border: colors.border,
      primary: colors.primary,
    },
  };
  return (
    <NavigationContainer ref={navigationRef} theme={navTheme}>
      <ThemedStatusBar />
      <Stack.Navigator screenOptions={{ headerShown: false, animation: 'slide_from_right', contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Screen name="Splash"              component={SplashScreen} />
        <Stack.Screen name="Onboarding"          component={OnboardingScreen} />
        <Stack.Screen name="Register"            component={RegisterScreen} />
        <Stack.Screen name="OTPVerification"     component={OTPScreen} />
        <Stack.Screen name="LocationSetup"       component={LocationSetupScreen} />
        <Stack.Screen name="AddressDetails"      component={AddressDetailsScreen} />
        <Stack.Screen name="LocationVerification" component={LocationVerification} />
        <Stack.Screen name="MainTabs"            component={MainTabs} />
        <Stack.Screen name="Checkout"            component={CheckoutScreen} />
        <Stack.Screen name="Payment"             component={PaymentScreen} />
        <Stack.Screen name="OrderConfirmation"   component={OrderConfirmation} />
        <Stack.Screen name="OrderTracking"       component={OrderTracking} />
        <Stack.Screen name="Notifications"       component={NotificationsScreen} options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="Profile"             component={ProfileScreen} />
        <Stack.Screen name="Support"             component={SupportScreen} />
        <Stack.Screen name="IncomingCall"        component={IncomingCallScreen} options={{ animation: 'slide_from_bottom', gestureEnabled: false }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  badge:     { position: 'absolute', top: -5, right: -10, borderRadius: 10, minWidth: 18, height: 18, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, borderWidth: 1.5 },
  badgeText: { color: '#fff', fontSize: 9, fontWeight: '800' },
});
