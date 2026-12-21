"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/providers/theme-provider";
import { Button } from "@/components/ui/button";

export function AuthThemeToggle() {
  const { theme, toggleTheme } = useTheme();

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      onClick={toggleTheme}
      aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
      title={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
      className="h-8 w-8 rounded-lg"
    >
      {theme === "light" ? (
        <Moon className="h-4 w-4 text-secondary" />
      ) : (
        <Sun className="h-4 w-4 text-secondary" />
      )}
    </Button>
  );
}
