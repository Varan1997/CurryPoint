import React from 'react';
import { NavigationContainer, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useDispatch, useSelector } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { View, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../utils/theme';
import { loadPartnerSession, refreshPartnerProfile } from '../store/slices/authSlice';

import SplashScreen       from '../screens/Splash';
import OnboardingScreen   from '../screens/Onboarding';
import LoginScreen        from '../screens/Login';
import OTPLoginScreen     from '../screens/Login/OTPScreen';
import AvailabilityScreen from '../screens/Availability';
import DashboardScreen    from '../screens/Dashboard';
import GroupsScreen       from '../screens/Groups';
import DeliveryMapScreen  from '../screens/DeliveryMap';
import OrderDetailsScreen from '../screens/OrderDetails';
import GroupDetailsScreen from '../screens/GroupDetails';
import CallingScreen      from '../screens/Calling';
import ReturnRequestScreen from '../screens/ReturnRequest';
import WalletScreen       from '../screens/Wallet';
import NotificationsScreen from '../screens/Notifications';
import SupportScreen       from '../screens/Support';

const Stack = createNativeStackNavigator();
const Tab   = createBottomTabNavigator();

function MainTabs() {
  const { colors } = useTheme();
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
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
        tabBarIcon: ({ focused, color }) => {
          const icons = {
            Dashboard: focused ? 'home'          : 'home-outline',
            Groups:    focused ? 'layers'        : 'layers-outline',
            Support:   focused ? 'headset'       : 'headset-outline',
            Wallet:    focused ? 'wallet'        : 'wallet-outline',
          };
          return <Ionicons name={icons[route.name] || 'ellipse-outline'} size={24} color={color} style={{ marginBottom: -2 }} />;
        },
      })}
    >
      <Tab.Screen name="Dashboard" component={DashboardScreen} />
      <Tab.Screen name="Groups"    component={GroupsScreen} />
      <Tab.Screen name="Support"   component={SupportScreen} />
      <Tab.Screen name="Wallet"    component={WalletScreen} />
    </Tab.Navigator>
  );
}

import AsyncStorage from '@react-native-async-storage/async-storage';

function SplashScreenWrapper({ navigation }) {
  const { sessionLoaded, token, partner } = useSelector((s) => s.auth);
  const dispatch = useDispatch();

  React.useEffect(() => {
    dispatch(loadPartnerSession());
  }, [dispatch]);

  React.useEffect(() => {
    if (!sessionLoaded) return;
    const timer = setTimeout(async () => {
      if (token && partner) {
        dispatch(refreshPartnerProfile());
        navigation.replace('MainTabs');
      } else {
        const onboarded = await AsyncStorage.getItem('partner_onboarded');
        navigation.replace(onboarded ? 'Login' : 'Onboarding');
      }
    }, 800);
    return () => clearTimeout(timer);
  }, [sessionLoaded, token, partner, navigation, dispatch]);

  return <SplashScreen navigation={navigation} />;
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
    <NavigationContainer theme={navTheme}>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="Splash"         component={SplashScreenWrapper} />
        <Stack.Screen name="Onboarding"     component={OnboardingScreen} />
        <Stack.Screen name="Login"          component={LoginScreen} />
        <Stack.Screen name="OTPLogin"       component={OTPLoginScreen} />
        <Stack.Screen name="Availability"   component={AvailabilityScreen} />
        <Stack.Screen name="MainTabs"       component={MainTabs} />
        <Stack.Screen name="OrderDetails"   component={OrderDetailsScreen} />
        <Stack.Screen name="GroupDetails"   component={GroupDetailsScreen} />
        <Stack.Screen name="DeliveryMap"    component={DeliveryMapScreen} />
        <Stack.Screen name="Calling"        component={CallingScreen} options={{ gestureEnabled: false, animation: 'slide_from_bottom' }} />
        <Stack.Screen name="ReturnRequest"  component={ReturnRequestScreen} />
        <Stack.Screen name="Notifications"  component={NotificationsScreen} options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="Support"        component={SupportScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}



