import React from 'react';
import { Modal } from './common/Modal';
import { Button } from './common/Button';

interface SessionTimeoutModalProps {
  isOpen: boolean;
  countdown: number;
  onStay: () => void;
  onLogout: () => void;
}

export const SessionTimeoutModal: React.FC<SessionTimeoutModalProps> = ({ isOpen, countdown, onStay, onLogout }) => {
    if (!isOpen) return null;

    const minutes = Math.floor(countdown / 60);
    const seconds = countdown % 60;

    return (
        <Modal isOpen={isOpen} onClose={onStay} title="Session Timeout Warning">
            <div className="text-center space-y-4">
                <p className="text-gray-300">
                    You have been inactive for a while. For your security, you will be logged out automatically.
                </p>
                <div className="text-4xl font-bold text-blue-400" aria-live="polite">
                    {`${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`}
                </div>
                 <p className="text-gray-400">
                    Please click "Stay Logged In" to continue your session.
                </p>
                <div className="flex justify-center gap-4 pt-4">
                    <Button variant="secondary" onClick={onLogout}>Logout</Button>
                    <Button onClick={onStay}>Stay Logged In</Button>
                </div>
            </div>
        </Modal>
    );
};
