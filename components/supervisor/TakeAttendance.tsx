import React, { useState, useEffect } from 'react';
import { AnyUser, Schedule, Course, StudentGroup, AttendanceRecord, Student, Role, Admin } from '../../types';
import { Card } from '../common/Card';
import { Input } from '../common/Input';
import { Button } from '../common/Button';
import { storageService } from '../../services/storageService';
import { FingerprintIcon } from '../icons';
import { useNotification } from '../common/NotificationSystem';
import { locationService } from '../../services/locationService';

interface TakeAttendanceProps {
    supervisorId: string;
}

export const TakeAttendance: React.FC<TakeAttendanceProps> = ({ supervisorId }) => {
    const { addNotification } = useNotification();
    const [assignedSchedules, setAssignedSchedules] = useState<Schedule[]>([]);
    const [courses, setCourses] = useState<Course[]>([]);
    const [groups, setGroups] = useState<StudentGroup[]>([]);
    const [selectedSchedule, setSelectedSchedule] = useState<Schedule | null>(null);
    const [groupStudents, setGroupStudents] = useState<Student[]>([]);

    const [studentId, setStudentId] = useState('');
    const [password, setPassword] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState<Student[]>([]);
    const [isSubmitting, setIsSubmitting] = useState(false);
    
    useEffect(() => {
        const allSchedules = storageService.get<Schedule[]>('schedules', []);
        setCourses(storageService.get<Course[]>('courses', []));
        setGroups(storageService.get<StudentGroup[]>('student_groups', []));
        setAssignedSchedules(allSchedules.filter(s => s.supervisorIds.includes(supervisorId)));
    }, [supervisorId]);

    useEffect(() => {
        if (selectedSchedule) {
            const allUsers = storageService.get<AnyUser[]>('users', []);
            const selectedGroup = groups.find(g => g.id === selectedSchedule.groupId);
            if (selectedGroup) {
                const studentsInGroup = allUsers.filter(user =>
                    user.role === Role.STUDENT && selectedGroup.studentIds.includes(user.id)
                ) as Student[];
                setGroupStudents(studentsInGroup);
            }
        } else {
            // Reset when deselecting schedule
            setGroupStudents([]);
            setSearchQuery('');
            setSearchResults([]);
            setStudentId('');
            setPassword('');
        }
    }, [selectedSchedule, groups]);
    
    useEffect(() => {
        if (searchQuery.trim() === '') {
            setSearchResults([]);
            return;
        }

        const results = groupStudents.filter(student =>
            student.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            student.id.toLowerCase().includes(searchQuery.toLowerCase())
        );
        setSearchResults(results);
    }, [searchQuery, groupStudents]);
    
    const performAttendanceAction = async (action: () => Promise<void>) => {
        setIsSubmitting(true);
        addNotification('Verifying location...', 'info');

        if (!navigator.geolocation) {
            addNotification("Geolocation is not available on this device.", 'error');
            setIsSubmitting(false);
            return;
        }

        navigator.geolocation.getCurrentPosition(
            (position) => {
                const supervisorLocation = {
                    lat: position.coords.latitude,
                    lon: position.coords.longitude,
                };
                
                const users = storageService.get<AnyUser[]>('users', []);
                const adminsWithLocation = (users.filter(u => u.role === Role.ADMIN && (u as Admin).location) as Admin[])
                    .sort((a, b) => (b.location!.timestamp) - (a.location!.timestamp));

                if (adminsWithLocation.length === 0) {
                    addNotification('No authoritative location set by a General Supervisor. Attendance cannot be taken.', 'error');
                    setIsSubmitting(false);
                    return;
                }

                const authoritativeLocation = adminsWithLocation[0].location!;
                const distance = locationService.getDistanceInMeters(supervisorLocation, { lat: authoritativeLocation.lat, lon: authoritativeLocation.lon });

                if (distance > 100) {
                    addNotification(`You are ${Math.round(distance)}m away from the lecture hub. You must be within 100m.`, 'error');
                    setIsSubmitting(false);
                    return;
                }

                addNotification(`Location verified (${Math.round(distance)}m away). Proceeding...`, 'success');
                action().finally(() => setIsSubmitting(false));
            },
            (error) => {
                addNotification(`Could not get location: ${error.message}`, 'error');
                setIsSubmitting(false);
            },
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
        );
    };
    
    const markPresent = async (method: 'password' | 'fingerprint') => {
        if (!selectedSchedule) {
            addNotification('No lecture selected.', 'error');
            return;
        }

        const group = groups.find(g => g.id === selectedSchedule.groupId);
        if(!group || !group.studentIds.includes(studentId)) {
            addNotification('Student is not in the group for this lecture.', 'error');
            return;
        }
        
        const allUsers = storageService.get<AnyUser[]>('users', []);
        const student = allUsers.find(u => u.id === studentId && u.role === Role.STUDENT) as Student | undefined;

        if (!student) {
            addNotification('Student ID not found.', 'error');
            return;
        }

        if (method === 'password') {
            const enteredPasswordHash = await storageService.hash(password);
            if (student.password !== enteredPasswordHash) {
                addNotification('Incorrect password for student.', 'error');
                return;
            }
        }
        
        if (method === 'fingerprint' && !student.hasFingerprint) {
            addNotification('Student has not registered a fingerprint.', 'error');
            return;
        }

        const now = new Date();
        const newRecord: AttendanceRecord = {
            id: `att-${Date.now()}`,
            studentId,
            scheduleId: selectedSchedule.id,
            date: now.toISOString().split('T')[0],
            time: now.toTimeString().split(' ')[0],
            status: 'Present'
        };
        
        const attendance = storageService.get<AttendanceRecord[]>('attendance', []);

        const alreadyMarked = attendance.find(rec => rec.studentId === studentId && rec.scheduleId === selectedSchedule.id && rec.date === newRecord.date);
        if (alreadyMarked) {
            addNotification(`Student ${student.name} already has an attendance record for this lecture.`, 'info');
            return;
        }

        attendance.push(newRecord);
        storageService.set('attendance', attendance);
        
        addNotification(`Student ${student.name} marked as present via ${method}.`, 'success');
        setStudentId('');
        setPassword('');
        setSearchQuery('');
    }

    const markAbsent = async () => {
        if (!selectedSchedule) {
            addNotification('No lecture selected.', 'error');
            return;
        }

        const group = groups.find(g => g.id === selectedSchedule.groupId);
        if(!group || !group.studentIds.includes(studentId)) {
            addNotification('Student is not in the group for this lecture.', 'error');
            return;
        }
        
        const allUsers = storageService.get<AnyUser[]>('users', []);
        const student = allUsers.find(u => u.id === studentId && u.role === Role.STUDENT) as Student | undefined;

        if (!student) {
            addNotification('Student ID not found.', 'error');
            return;
        }

        const now = new Date();
        const newRecord: AttendanceRecord = {
            id: `att-${Date.now()}`,
            studentId,
            scheduleId: selectedSchedule.id,
            date: now.toISOString().split('T')[0],
            time: now.toTimeString().split(' ')[0],
            status: 'Absent'
        };
        
        const attendance = storageService.get<AttendanceRecord[]>('attendance', []);

        const alreadyMarked = attendance.find(rec => rec.studentId === studentId && rec.scheduleId === selectedSchedule.id && rec.date === newRecord.date);
        if (alreadyMarked) {
            addNotification(`Student ${student.name} already has an attendance record for this lecture.`, 'info');
            return;
        }

        attendance.push(newRecord);
        storageService.set('attendance', attendance);
        
        addNotification(`Student ${student.name} marked as Absent.`, 'success');
        setStudentId('');
        setPassword('');
        setSearchQuery('');
    };
    
    const handleSelectStudent = (student: Student) => {
        setStudentId(student.id);
        setSearchQuery(''); // Clear search bar
        setSearchResults([]); // Hide results
    };

    const handleMarkPresent = (method: 'password' | 'fingerprint') => {
        performAttendanceAction(() => markPresent(method));
    }

    const handleMarkAbsent = () => {
        performAttendanceAction(markAbsent);
    }
    
    const getCourseName = (id: string) => courses.find(c => c.id === id)?.name || 'N/A';
    const getGroupName = (id: string) => groups.find(g => g.id === id)?.name || 'N/A';

    if (selectedSchedule) {
        return (
             <Card>
                <div className="flex justify-between items-start mb-4">
                    <div>
                        <h3 className="text-lg font-bold">Taking Attendance</h3>
                        <p className="text-blue-400">{getCourseName(selectedSchedule.courseId)} - {getGroupName(selectedSchedule.groupId)}</p>
                    </div>
                    <Button variant="secondary" onClick={() => setSelectedSchedule(null)}>Back to Lectures</Button>
                </div>
                <div className="max-w-sm mx-auto space-y-4">
                     <div className="relative">
                        <Input
                            label="Search Student by Name or ID"
                            value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)}
                            placeholder="Start typing to search..."
                            autoComplete="off"
                        />
                        {searchResults.length > 0 && (
                            <div className="absolute z-10 w-full mt-1 bg-gray-600 border border-gray-500 rounded-md shadow-lg max-h-48 overflow-y-auto">
                                <ul>
                                    {searchResults.map(student => (
                                        <li
                                            key={student.id}
                                            className="px-4 py-2 text-white cursor-pointer hover:bg-blue-700/50"
                                            onClick={() => handleSelectStudent(student)}
                                        >
                                            {student.name} <span className="text-gray-400">({student.id})</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </div>

                     <Input label="Student ID" value={studentId} onChange={e => setStudentId(e.target.value)} placeholder="Enter or select student ID"/>
                     <Input label="Student Password" type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Student enters their password"/>
                     <Button onClick={() => handleMarkPresent('password')} disabled={!studentId || !password || isSubmitting}>
                        {isSubmitting ? 'Verifying...' : 'Confirm Attendance by Password'}
                     </Button>
                     <div className="relative flex py-2 items-center">
                        <div className="flex-grow border-t border-gray-600"></div>
                        <span className="flex-shrink mx-4 text-gray-500">OR</span>
                        <div className="flex-grow border-t border-gray-600"></div>
                    </div>
                     <Button variant="secondary" onClick={() => handleMarkPresent('fingerprint')} disabled={!studentId || isSubmitting}>
                        <FingerprintIcon className="w-6 h-6"/>
                         {isSubmitting ? 'Verifying...' : 'Confirm Attendance by Fingerprint'}
                     </Button>
                     <div className="relative flex py-2 items-center">
                        <div className="flex-grow border-t border-gray-600"></div>
                        <span className="flex-shrink mx-4 text-gray-500">OR</span>
                        <div className="flex-grow border-t border-gray-600"></div>
                    </div>
                    <Button variant="danger" onClick={handleMarkAbsent} disabled={!studentId || isSubmitting}>
                         {isSubmitting ? 'Verifying...' : 'Mark Student as Absent'}
                    </Button>
                </div>
            </Card>
        )
    }

    return (
        <Card>
            <h3 className="text-lg font-bold mb-4">Select a Lecture to Begin</h3>
            <div className="space-y-3">
                {assignedSchedules.length > 0 ? assignedSchedules.map(s => (
                    <button key={s.id} onClick={() => setSelectedSchedule(s)} className="w-full text-left p-4 bg-gray-700/50 rounded-lg hover:bg-gray-700 transition">
                        <p className="font-bold text-white">{getCourseName(s.courseId)}</p>
                        <p className="text-sm text-gray-300">{getGroupName(s.groupId)}</p>
                        <p className="text-sm text-gray-400">{s.day}, {s.startTime} - {s.endTime}</p>
                    </button>
                )) : (
                    <p className="text-center text-gray-500 py-8">You have not been assigned to any lectures.</p>
                )}
            </div>
        </Card>
    )
}