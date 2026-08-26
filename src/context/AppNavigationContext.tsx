import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { AppSection, BreedingNavigationIntent } from '../types/app';

interface AppNavigationContextValue {
  section: AppSection;
  setSection: (section: AppSection) => void;
  breedingIntent: BreedingNavigationIntent | null;
  navigateToBreeding: (intent: BreedingNavigationIntent) => void;
  consumeBreedingIntent: () => BreedingNavigationIntent | null;
}

const AppNavigationContext = createContext<AppNavigationContextValue | null>(null);

export function AppNavigationProvider({ children }: { children: ReactNode }) {
  const [section, setSection] = useState<AppSection>('home');
  const [breedingIntent, setBreedingIntent] = useState<BreedingNavigationIntent | null>(null);

  const navigateToBreeding = useCallback((intent: BreedingNavigationIntent) => {
    setBreedingIntent(intent);
    setSection('breeding');
  }, []);

  const consumeBreedingIntent = useCallback(() => {
    const intent = breedingIntent;
    setBreedingIntent(null);
    return intent;
  }, [breedingIntent]);

  const value = useMemo(
    () => ({
      section,
      setSection,
      breedingIntent,
      navigateToBreeding,
      consumeBreedingIntent,
    }),
    [section, breedingIntent, navigateToBreeding, consumeBreedingIntent],
  );

  return <AppNavigationContext.Provider value={value}>{children}</AppNavigationContext.Provider>;
}

export function useAppNavigation() {
  const ctx = useContext(AppNavigationContext);
  if (!ctx) throw new Error('useAppNavigation must be used within AppNavigationProvider');
  return ctx;
}
