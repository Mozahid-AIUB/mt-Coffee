import { Tabs } from "expo-router";
import { CupSoda, User, UtensilsCrossed } from "lucide-react-native";

import { useTheme } from "../../src/theme/useTheme";

/**
 * The employee screens. A bottom tab bar replaces the web client's sidebar:
 * two destinations reached with one thumb, which is what a phone wants.
 */
export default function TabsLayout() {
  const c = useTheme();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.accent,
        tabBarInactiveTintColor: c.muted,
        tabBarStyle: {
          backgroundColor: c.surface,
          borderTopColor: c.border,
        },
        tabBarLabelStyle: {
          fontSize: c.fontSize.xs,
          fontWeight: "600",
        },
        sceneStyle: { backgroundColor: c.bg },
      }}
    >
      <Tabs.Screen
        name="lunch"
        options={{
          title: "Lunch",
          tabBarIcon: ({ color, size }) => (
            <UtensilsCrossed color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="snacks"
        options={{
          title: "Snacks",
          tabBarIcon: ({ color, size }) => <CupSoda color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="me"
        options={{
          title: "Me",
          tabBarIcon: ({ color, size }) => <User color={color} size={size} />,
        }}
      />
    </Tabs>
  );
}
