

import React, { useState, createContext, useEffect, useMemo } from 'react';
import { AnyUser, Role } from './types';
import { AuthScreen } from './components/AuthScreen';
import { AdminDashboard } from './views/AdminDashboard';
import { SupervisorDashboard } from './views/SupervisorDashboard';
import { ProfessorDashboard } from './views/ProfessorDashboard';
import { StudentDashboard } from './views/StudentDashboard';
import { storageService } from './services/storageService';
import { NotificationProvider } from './components/common/NotificationSystem';
import { SessionTimeoutHandler } from './components/SessionTimeoutHandler';
// Note: A 'hooks' folder has been added to the project structure
// to house custom hooks like useStudentDashboardData. A 'components/supervisor'
// folder has also been added to organize supervisor-specific components.

interface AuthContextType {
  currentUser: AnyUser | null;
  login: (user: AnyUser) => void;
  logout: () => void;
  updateCurrentUser: (user: AnyUser) => void;
}

export const AuthContext = createContext<AuthContextType>({
  currentUser: null,
  login: () => {},
  logout: () => {},
  updateCurrentUser: () => {},
});


const App = () => {
  const [currentUser, setCurrentUser] = useState<AnyUser | null>(null);

  useEffect(() => {
    // Check for logged in user on mount
    const user = storageService.get<AnyUser | null>('currentUser', null);
    if(user) {
      setCurrentUser(user);
    }
  }, []);

  const authContextValue = useMemo(() => ({
    currentUser,
    login: (user: AnyUser) => {
      setCurrentUser(user);
      storageService.set('currentUser', user);
    },
    logout: () => {
      setCurrentUser(null);
      storageService.set('currentUser', null);
    },
    updateCurrentUser: (user: AnyUser) => {
      setCurrentUser(user);
      storageService.set('currentUser', user);
    },
  }), [currentUser]);


  const renderDashboard = () => {
    if (!currentUser) return null;

    switch (currentUser.role) {
      case Role.ADMIN:
        return <AdminDashboard user={currentUser} />;
      case Role.SUPERVISOR:
        return <SupervisorDashboard user={currentUser} />;
      case Role.PROFESSOR:
        return <ProfessorDashboard user={currentUser} />;
      case Role.STUDENT:
        return <StudentDashboard user={currentUser} />;
      default:
        return <div>Unknown role</div>;
    }
  };

  return (
    <NotificationProvider>
      <AuthContext.Provider value={authContextValue}>
        <div className="min-h-screen bg-gray-900">
          {currentUser ? (
            <>
              <SessionTimeoutHandler />
              {renderDashboard()}
            </>
          ) : (
            <AuthScreen />
          )}
        </div>
      </AuthContext.Provider>
    </NotificationProvider>
  );
};

export default App;