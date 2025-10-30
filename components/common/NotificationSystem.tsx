
import React, { createContext, useState, useContext, useCallback, useEffect } from 'react';

// --- CONTEXT ---

export type NotificationType = 'success' | 'error' | 'info';

export interface Notification {
  id: number;
  message: string;
  type: NotificationType;
}

interface NotificationContextType {
  addNotification: (message: string, type?: NotificationType) => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export const useNotification = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotification must be used within a NotificationProvider');
  }
  return context;
};

// --- SINGLE TOAST COMPONENT ---

interface NotificationToastProps {
  notification: Notification;
  onDismiss: (id: number) => void;
}

const NotificationToast: React.FC<NotificationToastProps> = ({ notification, onDismiss }) => {
    const { id, message, type } = notification;
    const [isVisible, setIsVisible] = useState(false);

    useEffect(() => {
        // Mount animation
        const enterTimeout = setTimeout(() => setIsVisible(true), 50);

        // Auto-dismiss timer
        const timer = setTimeout(() => {
            setIsVisible(false); // Trigger fade-out animation
            setTimeout(() => onDismiss(id), 300); // Remove from DOM after animation
        }, 5000);
        
        return () => {
            clearTimeout(enterTimeout);
            clearTimeout(timer);
        }
    }, [id, onDismiss]);

    const handleDismiss = () => {
        setIsVisible(false);
        setTimeout(() => onDismiss(id), 300);
    };

    const typeClasses = {
        success: 'bg-green-600/90 border-green-500',
        error: 'bg-red-600/90 border-red-500',
        info: 'bg-blue-600/90 border-blue-500',
    };
    
    const iconSVG = {
      success: (
        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
      error: (
        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
      info: (
        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
    };

    return (
        <div 
            className={`flex items-start p-4 rounded-lg shadow-2xl text-white border-l-4 transition-all duration-300 ease-in-out backdrop-blur-sm w-full ${typeClasses[type]} ${isVisible ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-12'}`}
            role="alert"
        >
            <div className="flex-shrink-0 mr-3">{iconSVG[type]}</div>
            <div className="flex-grow">
                <p className="font-bold">{message}</p>
            </div>
            <button onClick={handleDismiss} className="ml-4 text-xl font-light leading-none opacity-70 hover:opacity-100">&times;</button>
        </div>
    );
};


// --- CONTAINER & PROVIDER ---

const NotificationContainer: React.FC<{
    notifications: Notification[],
    removeNotification: (id: number) => void 
}> = ({ notifications, removeNotification }) => {
    return (
        <div className="fixed top-5 right-5 z-[100] w-full max-w-sm space-y-3">
            {notifications.map(notification => (
                <NotificationToast key={notification.id} notification={notification} onDismiss={removeNotification} />
            ))}
        </div>
    );
};

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [notifications, setNotifications] = useState<Notification[]>([]);

  const removeNotification = useCallback((id: number) => {
    setNotifications(current => current.filter(n => n.id !== id));
  }, []);

  const addNotification = useCallback((message: string, type: NotificationType = 'info') => {
    const id = Date.now();
    // Prevent duplicate messages in quick succession
    setNotifications(current => {
        if (current.some(n => n.message === message)) {
            return current;
        }
        return [...current, { id, message, type }];
    });
  }, []);

  return (
    <NotificationContext.Provider value={{ addNotification }}>
      <NotificationContainer notifications={notifications} removeNotification={removeNotification} />
      {children}
    </NotificationContext.Provider>
  );
};
