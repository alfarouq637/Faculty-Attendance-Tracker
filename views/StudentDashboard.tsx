import React, { useState, useEffect } from 'react';
import { Student, AnyUser, Schedule, Course, Role, Admin, AttendanceRecord } from '../types';
import { Dashboard } from '../components/Dashboard';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { FingerprintIcon } from '../components/icons';
import { storageService } from '../services/storageService';
import { useNotification } from '../components/common/NotificationSystem';
import { useStudentDashboardData } from '../hooks/useStudentDashboardData';
import { locationService } from '../services/locationService';

const StudentSelfAttendance: React.FC<{
    user: Student;
    mySchedules: Schedule[];
    courses: Course[];
    onAttendanceMarked: () => void;
}> = ({ user, mySchedules, courses, onAttendanceMarked }) => {
    const { addNotification } = useNotification();
    const [todaysLectures, setTodaysLectures] = useState<Schedule[]>([]);
    const [isSubmitting, setIsSubmitting] = useState<Record<string, boolean>>({});
    
    useEffect(() => {
        const today = new Date().toLocaleDateString('en-US', { weekday: 'long' });
        setTodaysLectures(mySchedules.filter(s => s.day === today));
    }, [mySchedules]);

    const getCourseName = (courseId: string) => courses.find(c => c.id === courseId)?.name || 'Unknown Course';

    const handleMarkAttendance = (schedule: Schedule, method: 'location' | 'fingerprint') => {
        if (method === 'fingerprint' && !user.hasFingerprint) {
            addNotification('Please enable fingerprint in Account Settings first.', 'error');
            return;
        }

        setIsSubmitting(prev => ({ ...prev, [schedule.id]: true }));
        addNotification('Verifying your location...', 'info');

        if (!navigator.geolocation) {
            addNotification("Geolocation is not available on this device.", 'error');
            setIsSubmitting(prev => ({ ...prev, [schedule.id]: false }));
            return;
        }

        navigator.geolocation.getCurrentPosition(
            (position) => {
                const studentLocation = { lat: position.coords.latitude, lon: position.coords.longitude };
                const users = storageService.get<AnyUser[]>('users', []);
                const adminsWithLocation = (users.filter(u => u.role === Role.ADMIN && (u as Admin).location) as Admin[])
                    .sort((a, b) => (b.location!.timestamp) - (a.location!.timestamp));

                if (adminsWithLocation.length === 0) {
                    addNotification('Attendance cannot be recorded: No lecture location has been set by a General Supervisor.', 'error');
                    setIsSubmitting(prev => ({ ...prev, [schedule.id]: false }));
                    return;
                }
                
                const authoritativeLocation = adminsWithLocation[0].location!;
                const distance = locationService.getDistanceInMeters(studentLocation, { lat: authoritativeLocation.lat, lon: authoritativeLocation.lon });

                if (distance > 100) {
                    addNotification(`You are ${Math.round(distance)}m away. You must be within 100m of the lecture location.`, 'error');
                    setIsSubmitting(prev => ({ ...prev, [schedule.id]: false }));
                    return;
                }
                
                // Location is valid, now record attendance
                const now = new Date();
                const newRecord: AttendanceRecord = {
                    id: `att-${Date.now()}`,
                    studentId: user.id,
                    scheduleId: schedule.id,
                    date: now.toISOString().split('T')[0],
                    time: now.toTimeString().split(' ')[0],
                    status: 'Present'
                };
                
                const attendance = storageService.get<AttendanceRecord[]>('attendance', []);
                const alreadyMarked = attendance.some(rec => rec.studentId === user.id && rec.scheduleId === schedule.id && rec.date === newRecord.date);

                if (alreadyMarked) {
                    addNotification('You have already been marked for this lecture today.', 'info');
                    setIsSubmitting(prev => ({ ...prev, [schedule.id]: false }));
                    return;
                }

                attendance.push(newRecord);
                storageService.set('attendance', attendance);
                addNotification(`Successfully marked present for ${getCourseName(schedule.courseId)}!`, 'success');
                onAttendanceMarked(); // Refetch data
                setIsSubmitting(prev => ({ ...prev, [schedule.id]: false }));

            },
            (error) => {
                 addNotification(`Could not get location: ${error.message}`, 'error');
                 setIsSubmitting(prev => ({ ...prev, [schedule.id]: false }));
            },
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
        );
    };

    const isLectureActive = (schedule: Schedule) => {
        const now = new Date();
        const [startH, startM] = schedule.startTime.split(':').map(Number);
        const [endH, endM] = schedule.endTime.split(':').map(Number);

        const startTime = new Date();
        startTime.setHours(startH, startM, 0, 0);

        const endTime = new Date();
        endTime.setHours(endH, endM, 0, 0);

        return now >= startTime && now <= endTime;
    };

    return (
        <Card>
            <h2 className="text-xl font-bold text-white mb-4">Today's Lectures</h2>
            <div className="space-y-3">
                {todaysLectures.length > 0 ? todaysLectures.map(schedule => {
                    const isActive = isLectureActive(schedule);
                    return (
                        <div key={schedule.id} className="flex items-center justify-between p-4 bg-gray-700/50 rounded-lg">
                            <div>
                                <p className="font-bold text-white">{getCourseName(schedule.courseId)}</p>
                                <p className="text-sm text-gray-400">{schedule.startTime} - {schedule.endTime}</p>
                            </div>
                            <div className="flex items-center gap-2">
                                <Button 
                                    onClick={() => handleMarkAttendance(schedule, 'location')} 
                                    disabled={!isActive || isSubmitting[schedule.id]}
                                    className="w-auto"
                                >
                                    {isSubmitting[schedule.id] ? 'Submitting...' : 'Mark Present'}
                                </Button>
                                <Button
                                    onClick={() => handleMarkAttendance(schedule, 'fingerprint')}
                                    disabled={!isActive || isSubmitting[schedule.id] || !user.hasFingerprint}
                                    title={!user.hasFingerprint ? "Enable fingerprint in Account Settings" : "Mark present using fingerprint"}
                                    variant="secondary"
                                    className="w-auto p-2"
                                >
                                    <FingerprintIcon className="w-6 h-6"/>
                                </Button>
                            </div>
                        </div>
                    );
                }) : (
                    <p className="text-center text-gray-500 py-4">No lectures scheduled for today.</p>
                )}
            </div>
        </Card>
    )
}

export const StudentDashboard: React.FC<{ user: Student }> = ({ user }) => {
    const { addNotification } = useNotification();
    const [hasFingerprint, setHasFingerprint] = useState(user.hasFingerprint || false);

    const { myAttendance, loginHistory, courses, schedules, mySchedules, isLoading, refetch } = useStudentDashboardData(user.id);

    const handleFingerprintToggle = () => {
        const updatedFingerprintStatus = !hasFingerprint;
        setHasFingerprint(updatedFingerprintStatus);

        const users = storageService.get<AnyUser[]>('users', []);
        const updatedUsers = users.map(u => {
            if (u.id === user.id) {
                return { ...u, hasFingerprint: updatedFingerprintStatus };
            }
            return u;
        });

        storageService.set('users', updatedUsers);
        addNotification(`Fingerprint registration ${updatedFingerprintStatus ? 'enabled' : 'disabled'}.`, 'success');
    };
    
    const getCourseName = (scheduleId: string): string => {
        const schedule = schedules.find(s => s.id === scheduleId);
        if (!schedule) return 'Unknown';
        const course = courses.find(c => c.id === schedule.courseId);
        return course ? course.name : 'Unknown Course';
    };

    return (
        <Dashboard user={user}>
            <div className="grid gap-6 md:grid-cols-3">
                <div className="md:col-span-2 space-y-6">
                    <StudentSelfAttendance 
                        user={user} 
                        mySchedules={mySchedules}
                        courses={courses}
                        onAttendanceMarked={refetch}
                    />

                    <Card>
                        <h2 className="text-xl font-bold text-white mb-4">My Attendance History</h2>
                        <div className="overflow-x-auto max-h-96">
                            <table className="w-full text-sm text-left text-gray-400">
                                <thead className="text-xs text-gray-300 uppercase bg-gray-700 sticky top-0">
                                    <tr>
                                        <th scope="col" className="px-6 py-3">Course</th>
                                        <th scope="col" className="px-6 py-3">Date & Time</th>
                                        <th scope="col" className="px-6 py-3">Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {isLoading ? (
                                        <tr>
                                            <td colSpan={3} className="text-center py-8 text-gray-500">Loading data...</td>
                                        </tr>
                                    ) : myAttendance.length > 0 ? myAttendance.map((record, index) => (
                                        <tr key={index} className="bg-gray-800 border-b border-gray-700 hover:bg-gray-600/50">
                                            <td className="px-6 py-4 font-medium text-white">{getCourseName(record.scheduleId)}</td>
                                            <td className="px-6 py-4">{new Date(`${record.date}T${record.time}`).toLocaleString()}</td>
                                            <td className="px-6 py-4">
                                                <span className={`px-2 py-1 rounded-full text-xs font-semibold ${record.status === 'Present' ? 'bg-green-900 text-green-300' : 'bg-red-900 text-red-300'}`}>
                                                    {record.status}
                                                </span>
                                            </td>
                                        </tr>
                                    )) : (
                                        <tr>
                                            <td colSpan={3} className="text-center py-8 text-gray-500">No records found.</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </Card>

                    <Card>
                        <h2 className="text-xl font-bold text-white mb-4">My Login History</h2>
                        <div className="overflow-x-auto max-h-96">
                            <table className="w-full text-sm text-left text-gray-400">
                                <thead className="text-xs text-gray-300 uppercase bg-gray-700 sticky top-0">
                                    <tr>
                                        <th scope="col" className="px-6 py-3">Date & Time</th>
                                        <th scope="col" className="px-6 py-3">Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {isLoading ? (
                                         <tr>
                                            <td colSpan={2} className="text-center py-8 text-gray-500">Loading data...</td>
                                        </tr>
                                    ) : loginHistory.length > 0 ? loginHistory.map((attempt) => (
                                        <tr key={attempt.id} className="bg-gray-800 border-b border-gray-700 hover:bg-gray-600/50">
                                            <td className="px-6 py-4">{new Date(attempt.timestamp).toLocaleString()}</td>
                                            <td className="px-6 py-4">
                                                <span className={`px-2 py-1 rounded-full text-xs font-semibold ${attempt.status === 'Success' ? 'bg-green-900 text-green-300' : 'bg-red-900 text-red-300'}`}>
                                                    {attempt.status}
                                                </span>
                                            </td>
                                        </tr>
                                    )) : (
                                        <tr>
                                            <td colSpan={2} className="text-center py-8 text-gray-500">No login attempts recorded.</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </Card>
                </div>
                <div>
                    <Card>
                        <h2 className="text-xl font-bold text-white mb-4">Account Settings</h2>
                        <div className="space-y-4">
                            <div className="flex items-center justify-between p-3 bg-gray-700/50 rounded-md">
                                <div>
                                    <h3 className="font-semibold">Fingerprint Login</h3>
                                    <p className={`text-sm ${hasFingerprint ? 'text-green-400' : 'text-yellow-400'}`}>
                                        {hasFingerprint ? 'Enabled' : 'Not registered'}
                                    </p>
                                </div>
                                <FingerprintIcon className={`w-8 h-8 ${hasFingerprint ? 'text-green-400' : 'text-gray-500'}`} />
                            </div>
                            <Button onClick={handleFingerprintToggle} variant="secondary">
                                {hasFingerprint ? 'Disable Fingerprint' : 'Register Fingerprint'}
                            </Button>
                            <p className="text-xs text-gray-500 text-center">
                                This allows you to mark attendance using your fingerprint on the supervisor's device.
                            </p>
                        </div>
                    </Card>
                </div>
            </div>
        </Dashboard>
    );
};