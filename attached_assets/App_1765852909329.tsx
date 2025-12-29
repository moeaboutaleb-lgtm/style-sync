import { useEffect } from 'react';
import * as SplashScreen from 'expo-splash-screen';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { StatusBar } from 'expo-status-bar';
import { QueryClientProvider, QueryClient } from '@tanstack/react-query';
import WardrobeScreen from './app/wardrobe';
import GenerateScreen from './app/generate';

SplashScreen.preventAutoHideAsync();

const Tab = createBottomTabNavigator();
const queryClient = new QueryClient();

const COLORS = {
  primary: '#D93A7F',
  accent: '#FFD93D',
  cream: '#F5F0E8',
  black: '#000000',
  white: '#FFFFFF',
};

export default function App() {
  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <NavigationContainer>
        <Tab.Navigator
          screenOptions={{
            headerStyle: {
              backgroundColor: COLORS.primary,
              borderBottomWidth: 4,
              borderBottomColor: COLORS.accent,
            },
            headerTintColor: COLORS.white,
            headerTitleStyle: {
              fontWeight: 'bold',
              fontSize: 18,
            },
            tabBarStyle: {
              backgroundColor: COLORS.white,
              borderTopWidth: 3,
              borderTopColor: COLORS.primary,
              paddingBottom: 8,
              paddingTop: 8,
              height: 70,
            },
            tabBarActiveTintColor: COLORS.primary,
            tabBarInactiveTintColor: '#999',
            tabBarLabelStyle: {
              fontWeight: '600',
              marginTop: 4,
            },
          }}
        >
          <Tab.Screen name="Wardrobe" component={WardrobeScreen} options={{ title: 'My Wardrobe' }} />
          <Tab.Screen name="Generate" component={GenerateScreen} options={{ title: 'Generate' }} />
        </Tab.Navigator>
      </NavigationContainer>
      <StatusBar style="light" />
    </QueryClientProvider>
  );
}
