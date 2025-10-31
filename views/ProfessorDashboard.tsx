import React, { useState, useEffect, useCallback } from 'react';
import { Professor, Student, AttendanceRecord, AnyUser, Role, Schedule, Course } from '../types';
import { Dashboard } from '../components/Dashboard';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { storageService } from '../services/storageService';
import { useNotification } from '../components/common/NotificationSystem';
import { ProfessorTakeAttendance } from '../components/professor/ProfessorTakeAttendance';

const ViewAttendanceReports: React.FC<{ user: Professor }> = ({ user }) => {
    const { addNotification } = useNotification();
    const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
    const [students, setStudents] = useState<Student[]>([]);
    const [courses, setCourses] = useState<Course[]>([]);
    const [schedules, setSchedules] = useState<Schedule[]>([]);

    const loadData = useCallback(() => {
        const allUsers = storageService.get<AnyUser[]>('users', []);
        setStudents(allUsers.filter(u => u.role === Role.STUDENT) as Student[]);
        
        const allCourses = storageService.get<Course[]>('courses', []);
        setCourses(allCourses);
        const myCourses = allCourses.filter(c => c.professorId === user.id);
        const myCourseIds = myCourses.map(c => c.id);

        const allSchedules = storageService.get<Schedule[]>('schedules', []);
        setSchedules(allSchedules);
        const mySchedules = allSchedules.filter(s => myCourseIds.includes(s.courseId));
        const myScheduleIds = mySchedules.map(s => s.id);

        const allAttendance = storageService.get<AttendanceRecord[]>('attendance', []);
        const myAttendance = allAttendance.filter(rec => myScheduleIds.includes(rec.scheduleId));
        setAttendance(myAttendance);
    }, [user.id]);

    useEffect(() => {
        loadData();
        window.addEventListener('storage_updated', loadData);
        return () => {
            window.removeEventListener('storage_updated', loadData);
        };
    }, [loadData]);

    const getStudentName = (studentId: string) => {
        return students.find(s => s.id === studentId)?.name || 'Unknown';
    };
    
    const getCourseAndGroup = (scheduleId: string): string => {
        const schedule = schedules.find(s => s.id === scheduleId);
        if(!schedule) return 'Unknown Lecture';
        const course = courses.find(c => c.id === schedule.courseId);
        return course ? course.name : 'Unknown Course';
    }

    const exportToCSV = () => {
        if (attendance.length === 0) {
            addNotification("No attendance data to export.", 'info');
            return;
        }

        let csvContent = "data:text/csv;charset=utf-8,No.,Student ID,Student Name,Course,Date,Time,Status,Grade\n";
        
        attendance.forEach((record, index) => {
            const studentName = getStudentName(record.studentId);
            const courseName = getCourseAndGroup(record.scheduleId);
            const date = new Date(`${record.date}T${record.time}`);
            const formattedDate = date.toLocaleDateString();
            const formattedTime = date.toLocaleTimeString();
            const row = [index + 1, record.studentId, `"${studentName}"`, `"${courseName}"`, formattedDate, formattedTime, record.status, ''].join(',');
            csvContent += row + "\n";
        });
        
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `attendance_report_${user.name.replace(' ','_')}_${new Date().toISOString().split('T')[0]}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    return (
        <Card>
            <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-bold text-white">Your Attendance Records</h2>
                <Button onClick={exportToCSV} disabled={attendance.length === 0}>
                    Export as Excel (CSV)
                </Button>
            </div>
            <div className="overflow-x-auto">
                <table className="w-full text-sm text-left text-gray-400">
                    <thead className="text-xs text-gray-300 uppercase bg-gray-700">
                        <tr>
                            <th scope="col" className="px-6 py-3">Student Name</th>
                            <th scope="col" className="px-6 py-3">Student ID</th>
                            <th scope="col" className="px-6 py-3">Course</th>
                            <th scope="col" className="px-6 py-3">Date</th>
                            <th scope="col" className="px-6 py-3">Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        {attendance.map((record) => (
                            <tr key={record.id} className="bg-gray-800 border-b border-gray-700 hover:bg-gray-600/50">
                                <td className="px-6 py-4 font-medium text-white">{getStudentName(record.studentId)}</td>
                                <td className="px-6 py-4">{record.studentId}</td>
                                <td className="px-6 py-4">{getCourseAndGroup(record.scheduleId)}</td>
                                <td className="px-6 py-4">{new Date(`${record.date}T${record.time}`).toLocaleString()}</td>
                                <td className="px-6 py-4">
                                    <span className={`px-2 py-1 rounded-full text-xs font-semibold ${record.status === 'Present' ? 'bg-green-900 text-green-300' : 'bg-red-900 text-red-300'}`}>
                                        {record.status}
                                    </span>
                                </td>
                            </tr>
                        ))}
                         {attendance.length === 0 && (
                            <tr>
                                <td colSpan={5} className="text-center py-8 text-gray-500">No attendance records found for your courses.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </Card>
    );
};


const TABS = ['Take Attendance', 'View Reports'];

export const ProfessorDashboard: React.FC<{ user: Professor }> = ({ user }) => {
    const [activeTab, setActiveTab] = useState(TABS[0]);

    return (
        <Dashboard user={user}>
            <div className="mb-6 border-b border-gray-700">
                <nav className="-mb-px flex space-x-6 overflow-x-auto">
                {TABS.map(tab => (
                    <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`whitespace-nowrap pb-4 px-1 border-b-2 font-medium text-sm ${
                        activeTab === tab
                        ? 'border-blue-500 text-blue-400'
                        : 'border-transparent text-gray-500 hover:text-gray-300 hover:border-gray-500'
                    }`}
                    >
                    {tab}
                    </button>
                ))}
                </nav>
            </div>
            
            <div>
                {activeTab === 'Take Attendance' && <ProfessorTakeAttendance professorId={user.id} />}
                {activeTab === 'View Reports' && <ViewAttendanceReports user={user} />}
            </div>
        </Dashboard>
    );
};