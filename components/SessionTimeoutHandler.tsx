import React, { useState, useEffect, useContext, useRef, useCallback } from 'react';
import { AuthContext } from '../App';
import { useNotification } from './common/NotificationSystem';
import { SessionTimeoutModal } from './SessionTimeoutModal';

const IDLE_TIMEOUT_DURATION = 15 * 60 * 1000; // 15 minutes
const WARNING_DURATION = 2 * 60 * 1000;      // 2 minutes

export const SessionTimeoutHandler: React.FC = () => {
    const { logout } = useContext(AuthContext);
    const { addNotification } = useNotification();

    const [isWarningModalOpen, setWarningModalOpen] = useState(false);
    const [countdown, setCountdown] = useState(WARNING_DURATION / 1000);

    const idleTimerRef = useRef<number | undefined>();
    const countdownTimerRef = useRef<number | undefined>();

    const handleLogout = useCallback(() => {
        setWarningModalOpen(false);
        logout();
        addNotification('You have been logged out due to inactivity.', 'info');
        
        clearTimeout(idleTimerRef.current);
        clearInterval(countdownTimerRef.current);
    }, [logout, addNotification]);

    const startWarningCountdown = useCallback(() => {
        setWarningModalOpen(true);
        setCountdown(WARNING_DURATION / 1000);

        countdownTimerRef.current = window.setInterval(() => {
            setCountdown(prev => {
                if (prev <= 1) {
                    clearInterval(countdownTimerRef.current);
                    handleLogout();
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);
    }, [handleLogout]);

    const resetTimers = useCallback(() => {
        clearTimeout(idleTimerRef.current);
        clearInterval(countdownTimerRef.current);
        
        if (isWarningModalOpen) {
            setWarningModalOpen(false);
        }
        
        idleTimerRef.current = window.setTimeout(
            startWarningCountdown,
            IDLE_TIMEOUT_DURATION - WARNING_DURATION
        );
    }, [isWarningModalOpen, startWarningCountdown]);

    useEffect(() => {
        const events: (keyof WindowEventMap)[] = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll'];
        
        const eventHandler = () => resetTimers();
        
        events.forEach(event => window.addEventListener(event, eventHandler));
        
        resetTimers(); // Initial start
        
        return () => {
            events.forEach(event => window.removeEventListener(event, eventHandler));
            clearTimeout(idleTimerRef.current);
            clearInterval(countdownTimerRef.current);
        };
    }, [resetTimers]);

    return (
        <SessionTimeoutModal
            isOpen={isWarningModalOpen}
            countdown={countdown}
            onStay={resetTimers}
            onLogout={handleLogout}
        />
    );
};
