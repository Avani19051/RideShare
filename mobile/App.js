import React, { useEffect, useState } from "react";
import { DefaultTheme, NavigationContainer, createNavigationContainerRef } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFonts } from "expo-font";
import { Ionicons } from "@expo/vector-icons";
import { Anton_400Regular } from "@expo-google-fonts/anton/400Regular";
import { RedHatDisplay_300Light } from "@expo-google-fonts/red-hat-display/300Light";
import { RedHatDisplay_500Medium } from "@expo-google-fonts/red-hat-display/500Medium";
import { RedHatDisplay_700Bold } from "@expo-google-fonts/red-hat-display/700Bold";
import { RedHatText_400Regular } from "@expo-google-fonts/red-hat-text/400Regular";
import { RedHatText_500Medium } from "@expo-google-fonts/red-hat-text/500Medium";
import { RedHatText_600SemiBold } from "@expo-google-fonts/red-hat-text/600SemiBold";

import { FeedbackHost, toast } from "./components/Feedback";
import { skipIntro } from "./components/Intro";
import TabBar from "./components/TabBar";
import { useWide } from "./components/ui";
import { setSessionExpiredHandler } from "./lib/api";
import LoginScreen from "./screens/LoginScreen";
import ProfileScreen from "./screens/ProfileScreen";
import CreateTripScreen from "./screens/CreateTripScreen";
import GroupsScreen from "./screens/GroupsScreen";
import GroupDetailsScreen from "./screens/GroupDetailsScreen";
import { C } from "./theme";

SplashScreen.preventAutoHideAsync().catch(() => {});

const nav = createNavigationContainerRef();
const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();
const theme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: C.paper, primary: C.green } };

function MainTabs() {
  const wide = useWide();
  return (
    <Tab.Navigator tabBar={(p) => <TabBar {...p} />} screenOptions={{ headerShown: false, tabBarPosition: wide ? "top" : "bottom" }}>
      <Tab.Screen name="Groups" component={GroupsScreen} options={{ title: "Find a ride" }} />
      <Tab.Screen name="CreateTrip" component={CreateTripScreen} options={{ title: "Offer a ride" }} />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: "You" }} />
    </Tab.Navigator>
  );
}

export default function App() {
  const [initialRoute, setInitialRoute] = useState(null);
  const [fontsLoaded, fontError] = useFonts({
    ...Ionicons.font, Anton_400Regular, RedHatDisplay_300Light, RedHatDisplay_500Medium, RedHatDisplay_700Bold,
    RedHatText_400Regular, RedHatText_500Medium, RedHatText_600SemiBold,
  });
  const ready = initialRoute && (fontsLoaded || fontError);

  useEffect(() => {
    // Skip the login screen if a session is already saved
    Promise.all([AsyncStorage.getItem("user"), AsyncStorage.getItem("refreshToken")])
      .then(([user, token]) => {
        if (user && token) skipIntro(); // the opening is for people arriving at the login page
        setInitialRoute(user && token ? "Main" : "Login");
      })
      .catch(() => setInitialRoute("Login"));
    setSessionExpiredHandler(() => {
      if (!nav.isReady() || nav.getCurrentRoute()?.name === "Login") return;
      nav.reset({ index: 0, routes: [{ name: "Login" }] });
      toast("You've been logged out. Log in again to continue.", "error");
    });
  }, []);

  useEffect(() => { if (ready) SplashScreen.hideAsync().catch(() => {}); }, [ready]);
  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <NavigationContainer ref={nav} theme={theme} documentTitle={{ formatter: (o) => (o?.title ? `${o.title} | RideShare` : "RideShare") }}>
        <Stack.Navigator initialRouteName={initialRoute} screenOptions={{ headerShown: false }}>
          <Stack.Screen name="Login" component={LoginScreen} options={{ title: "Log in" }} />
          <Stack.Screen name="Main" component={MainTabs} />
          <Stack.Screen name="GroupDetails" component={GroupDetailsScreen} options={{ title: "Ride" }} />
        </Stack.Navigator>
      </NavigationContainer>
      <FeedbackHost />
    </SafeAreaProvider>
  );
}
