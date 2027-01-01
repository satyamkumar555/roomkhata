import { useEffect, useRef } from 'react';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { useAppStore } from './store/useAppStore';
import { AppShell } from './components/layout/AppShell';
import { OnboardingView } from './components/views/OnboardingView';
import { DashboardView } from './components/views/DashboardView';
import { ExpensesView } from './components/views/ExpensesView';
import { MembersView } from './components/views/MembersView';
import { SettlementsView } from './components/views/SettlementsView';
import { ReportsView } from './components/views/ReportsView';
import { SettingsView } from './components/views/SettingsView';
import { RoomModal } from './components/modals/RoomModal';
import { ExpenseModal } from './components/modals/ExpenseModal';
import { UpdateAnnouncementModal } from './components/modals/UpdateAnnouncementModal';
import { ToastContainer } from './components/ui/Toast';

export default function App() {
  const initialized = useAppStore((s) => s.initialized);
  const initialize = useAppStore((s) => s.initialize);
  const activeTab = useAppStore((s) => s.activeTab);
  const activeRoomId = useAppStore((s) => s.activeRoomId);
  const initError = useAppStore((s) => s.initError);

  const lastBackPressRef = useRef<number>(0);

  useEffect(() => {
    void initialize();
  }, [initialize]);

  // Smart Android hardware/gesture back button handling (never close app unexpectedly)
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    const listenerPromise = CapApp.addListener('backButton', () => {
      const state = useAppStore.getState();

      // 1. Close Expense modal if open
      if (state.expenseModalOpen) {
        state.closeExpenseModal();
        return;
      }

      // 2. Close Room create/join modal if open
      if (state.roomModalMode !== null) {
        state.openRoomModal(null);
        return;
      }

      // 3. Return to Home tab if currently on another tab inside a room
      if (state.activeRoomId && state.activeTab !== 'home') {
        state.setActiveTab('home');
        return;
      }

      // 4. Double-press back within 2 seconds to exit app
      const now = Date.now();
      if (now - lastBackPressRef.current < 2000) {
        void CapApp.exitApp();
      } else {
        lastBackPressRef.current = now;
        state.addToast('Press back again to exit', 'info');
      }
    });

    return () => {
      void listenerPromise.then((handle) => handle.remove());
    };
  }, []);

  // Also prevent accidental browser/PWA back navigation closing the screen from sub-tabs/modals
  useEffect(() => {
    if (Capacitor.isNativePlatform()) return;
    const handlePop = () => {
      const state = useAppStore.getState();
      if (state.expenseModalOpen) {
        state.closeExpenseModal();
        window.history.pushState(null, '', window.location.href);
        return;
      }
      if (state.roomModalMode !== null) {
        state.openRoomModal(null);
        window.history.pushState(null, '', window.location.href);
        return;
      }
      if (state.activeRoomId && state.activeTab !== 'home') {
        state.setActiveTab('home');
        window.history.pushState(null, '', window.location.href);
      }
    };
    window.history.pushState(null, '', window.location.href);
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);

  if (!initialized) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 gap-3">
        <img
          src="/icon-192.png"
          alt="RoomKhata"
          className="w-14 h-14 rounded-2xl shadow-lg animate-pulse object-cover"
        />
        <div className="text-sm font-semibold text-slate-600 dark:text-slate-300">
          Connecting to RoomKhata…
        </div>
      </div>
    );
  }

  return (
    <>
      {initError && !activeRoomId && (
        <div className="bg-rose-600 text-white text-xs font-medium text-center py-2 px-4">
          {initError}
        </div>
      )}

      {!activeRoomId ? (
        <OnboardingView />
      ) : (
        <AppShell>
          {activeTab === 'home' && <DashboardView />}
          {activeTab === 'expenses' && <ExpensesView />}
          {activeTab === 'members' && <MembersView />}
          {activeTab === 'settlements' && <SettlementsView />}
          {activeTab === 'reports' && <ReportsView />}
          {activeTab === 'settings' && <SettingsView />}
        </AppShell>
      )}

      <RoomModal />
      <ExpenseModal />
      <UpdateAnnouncementModal />
      <ToastContainer />
    </>
  );
}
