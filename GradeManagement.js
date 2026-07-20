/**
 * ============================================================
 * GradeManagement - كلاس إدارة الدرجات (صفحة عرض فقط)
 * مع تنسيق مطابق لصفحة الدكتور
 * ============================================================
 */

class GradeManagement {
    constructor() {
        this.api = null;
        this.auth = null;
        this.container = document.getElementById('dynamicContent');
        this.isInitialized = false;
        this.isLoading = false;
        this.activeTab = 'july';

        // ============ البيانات ============
        this.academicYears = [];
        this.specializations = [];
        this.levels = [];
        this.subjects = [];
        this.studentTypes = ['الكل', 'عادي', 'متخلف'];
        this.grades = [];
        this.octoberGrades = [];
        this.allStudents = [];
        this.allPaths = [];
        this._gradeDataCache = {};

        // ============ الفلاتر ============
        this.filters = {
            academicYearId: null,
            specializationId: null,
            levelId: null,
            subjectId: null,
            semester: false,
            studentType: 'الكل',
            searchText: ''
        };

        this.octoberFilters = {
            academicYearId: null,
            specializationId: null,
            levelId: null,
            subjectId: null,
            semester: false,
            studentType: 'الكل',
            searchText: ''
        };

        this.entryBy = '';
        this.archive = this.loadArchive();
        this.stats = { totalStudents: 0, passed: 0, failed: 0, totalGrades: 0, average: 0 };
        this._debounceTimers = {};
        this._isFilterChange = false;
        this.currentSubjectData = null;
        this.students = [];
        this.gradesData = {};
        this.currentSubjectId = null;
        this.currentLevelId = 1;
        this.currentYearId = 3;
        this.currentSubjectType = '';
        this.currentFailGrade = 50;
        this.hasPractical = false;
        this.currentSemesterName = 0;
    }

    // ============================================================
    // 1. تهيئة الكلاسات
    // ============================================================
    initClasses() {
        try {
            if (typeof RealAPI !== 'undefined') {
                this.api = new RealAPI();
            } else {
                throw new Error('RealAPI غير موجود');
            }
            if (typeof AuthManager !== 'undefined') {
                this.auth = new AuthManager();
            }
            this.isInitialized = true;
            console.log('✅ GradeManagement initialized');
            return true;
        } catch (error) {
            console.error('❌ خطأ في تهيئة الكلاسات:', error);
            this._showError('فشل تهيئة النظام: ' + error.message);
            return false;
        }
    }

    // ============================================================
    // 2. إدارة سجل الأرشفة
    // ============================================================
    loadArchive() {
        try {
            const saved = localStorage.getItem('grades_archive');
            return saved ? JSON.parse(saved) : [];
        } catch { return []; }
    }

    saveToArchive(studentName, action, details = '') {
        try {
            const currentUser = this.auth ? this.auth.getCurrentUser() : null;
            this.archive.unshift({
                id: Date.now(),
                studentName: studentName || 'جميع الطلاب',
                date: new Date().toLocaleString('ar-EG'),
                action: action,
                details: details,
                performedBy: currentUser?.FullName || currentUser?.Username || 'المدير',
                timestamp: Date.now()
            });
            if (this.archive.length > 100) this.archive.length = 100;
            localStorage.setItem('grades_archive', JSON.stringify(this.archive));
        } catch (e) {
            console.warn('⚠️ فشل حفظ سجل الأرشفة:', e);
        }
    }

    // ============================================================
    // 3. تحميل البيانات المساعدة
    // ============================================================
    async loadDropdowns() {
        try {
            if (!this.api && !this.initClasses()) return false;
            console.log('📡 تحميل القوائم...');

            const [years, specs, levels, subjects] = await Promise.all([
                this.api.get('/academicyears').catch(() => []),
                this.api.get('/specializations').catch(() => []),
                this.api.get('/levels').catch(() => []),
                this.api.get('/subjects').catch(() => [])
            ]);

            this.academicYears = Array.isArray(years) ? years : [];
            this.specializations = Array.isArray(specs) ? specs.filter(s => s.isActive !== false) : [];
            this.levels = Array.isArray(levels) ? levels : [];
            this.subjects = Array.isArray(subjects) ? subjects : [];

            console.log(`✅ تم تحميل: ${this.academicYears.length} سنوات, ${this.specializations.length} تخصصات, ${this.levels.length} مستويات, ${this.subjects.length} مواد`);

            await this.loadAllStudentsAndPaths();
            return true;
        } catch (error) {
            console.error('❌ خطأ في تحميل القوائم:', error);
            return false;
        }
    }

    // ============================================================
    // 4. جلب جميع الطلاب والمسارات الأكاديمية
    // ============================================================
    async loadAllStudentsAndPaths() {
        try {
            console.log('📡 جلب الطلاب والمسارات...');
            const students = await this.api.get('/students').catch(() => []);
            this.allStudents = Array.isArray(students) ? students : [];
            console.log(`✅ تم جلب ${this.allStudents.length} طالب`);

            const paths = await this.api.get('/academicpaths').catch(() => []);
            this.allPaths = Array.isArray(paths) ? paths : [];
            console.log(`✅ تم جلب ${this.allPaths.length} مسار أكاديمي`);

            return { students: this.allStudents, paths: this.allPaths };
        } catch (error) {
            console.error('❌ خطأ في جلب الطلاب والمسارات:', error);
            return { students: [], paths: [] };
        }
    }

    // ============================================================
    // 5. الحصول على PathId لطالب
    // ============================================================
    async getStudentPathId(studentId, levelId, yearId) {
        try {
            const student = this.allStudents.find(s => s.studentId === studentId);
            if (!student) return 0;

            const path = this.allPaths.find(p =>
                p.academicNumber === student.academicNumber &&
                p.levelId === levelId &&
                p.yearId === yearId
            );

            if (path) return path.pathId;

            const result = await this.api.get(`/academicpaths/by-student/${studentId}?levelId=${levelId}&yearId=${yearId}`).catch(() => null);
            if (result && result.pathId) return result.pathId;

            return 0;
        } catch (error) {
            console.error('❌ خطأ في جلب PathId:', error);
            return 0;
        }
    }

    // ============================================================
    // 6. جلب الطلاب حسب المستوى
    // ============================================================
    async getStudentsByLevel(specializationId, levelId, yearId) {
        try {
            console.log(`🔍 جلب الطلاب: spec=${specializationId}, level=${levelId}, year=${yearId}`);

            if (this.allPaths.length > 0) {
                const filteredPaths = this.allPaths.filter(p =>
                    p.specializationId === specializationId &&
                    p.levelId === levelId &&
                    p.yearId === yearId
                );
                console.log(`📊 تم العثور على ${filteredPaths.length} مسار متطابق`);

                const academicNumbers = filteredPaths.map(p => p.academicNumber);
                const students = this.allStudents
                    .filter(s => academicNumbers.includes(s.academicNumber))
                    .map(s => {
                        const path = filteredPaths.find(p => p.academicNumber === s.academicNumber);
                        return {
                            ...s,
                            pathId: path?.pathId || 0,
                            studentCategory: path?.studentCategory || 'عادي',
                            levelId: path?.levelId,
                            yearId: path?.yearId,
                            specializationId: path?.specializationId
                        };
                    });

                console.log(`✅ تم جلب ${students.length} طالب`);
                return students;
            }

            try {
                const response = await this.api.get(`/academicpaths/by-level?specializationId=${specializationId}&levelId=${levelId}&yearId=${yearId}`);
                if (Array.isArray(response) && response.length > 0) {
                    return response
                        .filter(p => p.student)
                        .map(p => ({
                            ...p.student,
                            pathId: p.pathId,
                            studentCategory: p.studentCategory || 'عادي',
                            levelId: p.levelId,
                            yearId: p.yearId,
                            specializationId: p.specializationId
                        }));
                }
            } catch (e) {
                console.warn('⚠️ فشل /academicpaths/by-level:', e.message);
            }

            console.warn('⚠️ لم يتم العثور على طلاب');
            return [];
        } catch (error) {
            console.error('❌ خطأ في جلب الطلاب حسب المستوى:', error);
            return [];
        }
    }

    // ============================================================
    // 7. جلب الدرجات حسب الفلاتر (يوليو)
    // ============================================================
    async loadGrades() {
        try {
            this.isLoading = true;
            console.log('🔄 تحميل الدرجات...');

            const { academicYearId, specializationId, levelId, subjectId, semester, studentType, searchText } = this.filters;

            if (!academicYearId || !subjectId || !levelId) {
                console.warn('⚠️ فلاتر غير مكتملة');
                this.grades = [];
                this.isLoading = false;
                this.calculateStats();
                this.refreshUI('july');
                return [];
            }

            console.log('📋 الفلاتر:', { academicYearId, specializationId, levelId, subjectId, semester });

            const subject = this.subjects.find(s => s.subjectId === subjectId);
            if (!subject) {
                console.error('❌ المادة غير موجودة:', subjectId);
                this.grades = [];
                this.isLoading = false;
                this.calculateStats();
                this.refreshUI('july');
                return [];
            }
            this.currentSubjectData = subject;
            this.currentSubjectId = subjectId;
            this.currentLevelId = levelId;
            this.currentSubjectType = subject.subjectType || '';
            this.currentFailGrade = subject.failGrade || 50;
            this.hasPractical = (subject.practical || 0) > 0;
            this.currentSemesterName = subject.semesterName === 'الفصل الثاني' ? 1 : 0;
            console.log('📚 المادة:', subject.subjectName);

            const students = await this.getStudentsByLevel(specializationId, levelId, academicYearId);
            this.students = students;
            console.log(`👨‍🎓 عدد الطلاب: ${students.length}`);

            if (students.length === 0) {
                console.warn('⚠️ لا يوجد طلاب في هذا المستوى');
                this.grades = [];
                this.isLoading = false;
                this.calculateStats();
                this.refreshUI('july');
                return [];
            }

            let gradesData = {};
            try {
                const response = await this.api.get(`/grades/subject/${subjectId}`);
                if (response && response.gradeData) {
                    gradesData = response.gradeData;
                    console.log(`📊 تم جلب درجات لـ ${Object.keys(gradesData).length} طالب`);
                } else {
                    console.warn('⚠️ لا توجد درجات أو تنسيق غير متوقع');
                }
            } catch (e) {
                console.warn('⚠️ فشل جلب الدرجات:', e.message);
            }
            this._gradeDataCache = gradesData;
            this.gradesData = {};

            for (const student of students) {
                const sid = student.studentId || student.id;
                const key = String(sid);
                const dbGrades = gradesData[key] || {};
                const pathId = student.pathId || await this.getStudentPathId(sid, levelId, academicYearId);

                this.gradesData[key] = {
                    midterm: {
                        value: dbGrades.midtermTheoretical !== undefined && dbGrades.midtermTheoretical !== null ? dbGrades.midtermTheoretical : '',
                        fromDB: dbGrades.midtermTheoretical !== undefined && dbGrades.midtermTheoretical !== null
                    },
                    final: {
                        value: dbGrades.finalTheoretical !== undefined && dbGrades.finalTheoretical !== null ? dbGrades.finalTheoretical : '',
                        fromDB: dbGrades.finalTheoretical !== undefined && dbGrades.finalTheoretical !== null
                    },
                    practical: {
                        value: dbGrades.practical !== undefined && dbGrades.practical !== null ? dbGrades.practical : '',
                        fromDB: dbGrades.practical !== undefined && dbGrades.practical !== null
                    },
                    coursework: {
                        value: dbGrades.coursework !== undefined && dbGrades.coursework !== null ? dbGrades.coursework : '',
                        fromDB: dbGrades.coursework !== undefined && dbGrades.coursework !== null
                    },
                    attendance: {
                        value: dbGrades.attendance !== undefined && dbGrades.attendance !== null ? dbGrades.attendance : '',
                        fromDB: dbGrades.attendance !== undefined && dbGrades.attendance !== null
                    },
                    pathId: pathId
                };
            }

            const mergedGrades = [];

            for (const student of students) {
                if (!student || !student.studentId) continue;

                const studentId = student.studentId.toString();
                const existingGrade = gradesData[studentId] || {};
                const gd = this.gradesData[studentId] || {};

                const studentCategory = student.studentCategory || 'عادي';
                if (studentType !== 'الكل' && studentCategory !== studentType) continue;

                if (searchText) {
                    const search = searchText.toLowerCase();
                    const name = (student.studentNameAr || '').toLowerCase();
                    const num = (student.academicNumber || '').toLowerCase();
                    if (!name.includes(search) && !num.includes(search)) continue;
                }

                const isFromDB = gd.midterm?.fromDB || gd.final?.fromDB || gd.practical?.fromDB || gd.coursework?.fromDB || gd.attendance?.fromDB;
                const subjectLevel = subject.levelId || 0;
                const studentCurrentLevel = student.levelId || levelId;
                const subjectCategory = subjectLevel < studentCurrentLevel ? 'حمل' : 'عادية';
                const pathId = gd.pathId || student.pathId || 0;

                const grade = {
                    gradeId: existingGrade.gradeId || 0,
                    studentId: student.studentId,
                    studentName: student.studentNameAr || student.studentName || 'غير معروف',
                    academicNumber: student.academicNumber || '',
                    studentCategory: studentCategory,
                    studentStatus: student.studentStatus || 'مستمر',
                    subjectId: subject.subjectId,
                    subjectName: subject.subjectName,
                    subjectType: this.currentSubjectType,
                    pathId: pathId,
                    midtermTheoretical: gd.midterm?.value !== '' ? parseFloat(gd.midterm.value) : null,
                    finalTheoretical: gd.final?.value !== '' ? parseFloat(gd.final.value) : null,
                    practical: gd.practical?.value !== '' ? parseFloat(gd.practical.value) : null,
                    courseWork: gd.coursework?.value !== '' ? parseFloat(gd.coursework.value) : null,
                    attendance: gd.attendance?.value !== '' ? parseFloat(gd.attendance.value) : null,
                    total: existingGrade.total !== undefined ? existingGrade.total : null,
                    maxCourseWork: subject.courseWorkDegree || 0,
                    maxMidterm: subject.midtermTheoretical || 0,
                    maxFinal: subject.finalTheoretical || 0,
                    maxPractical: subject.practical || 0,
                    maxAttendance: subject.attendance || 0,
                    failGrade: this.currentFailGrade,
                    maxDegree: subject.maxDegree || 100,
                    semesterName: this.currentSemesterName,
                    resultText: existingGrade.resultText || '',
                    studentRank: existingGrade.studentRank || null,
                    subjectCategory: subjectCategory,
                    entryBy: existingGrade.entryBy || '',
                    isMidtermInvalid: false,
                    isFinalInvalid: false,
                    isPracticalInvalid: false,
                    isCourseWorkInvalid: false,
                    isAttendanceInvalid: false,
                    isSelected: false,
                    serialNumber: 0,
                    resultStatus: existingGrade.resultStatus || 'قيد الرصد',
                    isFromDB: isFromDB,
                    midtermFromDB: gd.midterm?.fromDB || false,
                    finalFromDB: gd.final?.fromDB || false,
                    practicalFromDB: gd.practical?.fromDB || false,
                    courseworkFromDB: gd.coursework?.fromDB || false,
                    attendanceFromDB: gd.attendance?.fromDB || false
                };

                if (grade.midtermTheoretical !== null || grade.finalTheoretical !== null ||
                    grade.practical !== null || grade.courseWork !== null || grade.attendance !== null) {
                    this.calculateTotal(grade);
                }

                mergedGrades.push(grade);
            }

            mergedGrades.sort((a, b) => (a.studentName || '').localeCompare(b.studentName || ''));
            mergedGrades.forEach((g, i) => g.serialNumber = i + 1);

            this.grades = mergedGrades;
            this.calculateStats();

            console.log(`✅ تم تحميل ${this.grades.length} درجة`);
            this.isLoading = false;
            this.refreshUI('july');
            return this.grades;
        } catch (error) {
            console.error('❌ خطأ في تحميل الدرجات:', error);
            this.isLoading = false;
            this.grades = [];
            this.calculateStats();
            this.refreshUI('july');
            return [];
        }
    }

    // ============================================================
    // 8. حساب المجموع والنتيجة
    // ============================================================
    calculateTotal(grade) {
        const midterm = grade.midtermTheoretical || 0;
        const final = grade.finalTheoretical || 0;
        const practical = grade.practical || 0;
        const courseWork = grade.courseWork || 0;
        const attendance = grade.attendance || 0;

        if (midterm > grade.maxMidterm) {
            grade.midtermTheoretical = grade.maxMidterm;
            return this.calculateTotal(grade);
        }
        if (final > grade.maxFinal) {
            grade.finalTheoretical = grade.maxFinal;
            return this.calculateTotal(grade);
        }
        if (practical > grade.maxPractical) {
            grade.practical = grade.maxPractical;
            return this.calculateTotal(grade);
        }
        if (courseWork > grade.maxCourseWork) {
            grade.courseWork = grade.maxCourseWork;
            return this.calculateTotal(grade);
        }
        if (attendance > grade.maxAttendance) {
            grade.attendance = grade.maxAttendance;
            return this.calculateTotal(grade);
        }

        const total = midterm + final + practical + courseWork + attendance;
        grade.total = total;
        grade.resultText = this.calculateResultText(grade);
        return total;
    }

    calculateResultText(grade) {
        const subjectType = grade.subjectType || 'نظري';
        const total = grade.total || 0;
        const failGrade = grade.failGrade || 60;

        if (subjectType.includes('نظري') && !subjectType.includes('عملي')) {
            if (grade.finalTheoretical === 0) return 'راسب';
        } else if (subjectType.includes('عملي') && !subjectType.includes('نظري')) {
            if (grade.practical === 0) return 'راسب';
        } else if (subjectType.includes('نظري') && subjectType.includes('عملي')) {
            if (grade.finalTheoretical === 0 || grade.practical === 0) return 'راسب';
        }

        if (total >= 90) return 'ممتاز';
        if (total >= 80) return 'جيد جداً';
        if (total >= 70) return 'جيد';
        if (total >= 60) return 'مقبول';
        if (total >= failGrade) return 'ناجح';
        return 'راسب';
    }

    // ============================================================
    // 9. جلب درجات أكتوبر (التكميلي)
    // ============================================================
    async loadOctoberGrades() {
        try {
            this.isLoading = true;
            const { academicYearId, specializationId, levelId, subjectId, semester, studentType, searchText } = this.octoberFilters;

            if (!academicYearId || !subjectId || !levelId) {
                this.octoberGrades = [];
                this.isLoading = false;
                this.refreshUI('october');
                return [];
            }

            const failedStudents = await this.api.post('/grades/failed-for-october', {
                subjectId: subjectId,
                levelId: levelId,
                yearId: academicYearId,
                semester: semester,
                studentCategory: studentType === 'الكل' ? null : studentType,
                searchText: searchText || null
            }).catch(() => []);

            const existingMakeup = await this.api.get(`/makeup-subjects/filter?yearId=${academicYearId}&subjectId=${subjectId}`).catch(() => []);

            const merged = (Array.isArray(failedStudents?.data) ? failedStudents.data : (Array.isArray(failedStudents) ? failedStudents : []))
                .map(student => {
                    const existing = (Array.isArray(existingMakeup) ? existingMakeup : []).find(m => m.studentId === student.studentId);
                    if (studentType !== 'الكل' && student.studentCategory !== studentType) return null;
                    return {
                        gradeId: existing?.makeupSubjectId || 0,
                        studentId: student.studentId,
                        studentName: student.studentName || student.studentNameAr || 'غير معروف',
                        academicNumber: student.academicNumber || '',
                        studentCategory: student.studentCategory || 'عادي',
                        subjectId: subjectId,
                        originalGrade: student.originalGrade || student.total || 0,
                        makeupGrade: existing?.makeupGrade || null,
                        resultText: existing?.resultText || '',
                        failGrade: student.failGrade || 60,
                        pathId: student.pathId || 0,
                        isSelected: false,
                        serialNumber: 0,
                        subjectCategory: student.subjectCategory || 'عادية',
                        subjectType: student.subjectType || 'نظري',
                        resultStatus: student.resultStatus || 'قيد الرصد'
                    };
                })
                .filter(g => g !== null && g.studentId);

            if (searchText) {
                const search = searchText.toLowerCase();
                this.octoberGrades = merged.filter(g =>
                    (g.studentName || '').toLowerCase().includes(search) ||
                    (g.academicNumber || '').toLowerCase().includes(search)
                );
            } else {
                this.octoberGrades = merged;
            }

            this.isLoading = false;
            this.refreshUI('october');
            return this.octoberGrades;
        } catch (error) {
            console.error('❌ خطأ في تحميل درجات أكتوبر:', error);
            this.isLoading = false;
            this.octoberGrades = [];
            this.refreshUI('october');
            return [];
        }
    }

    // ============================================================
    // 10. حساب الإحصائيات
    // ============================================================
    calculateStats() {
        const grades = this.grades;
        this.stats.totalStudents = grades.length;
        this.stats.totalGrades = grades.filter(g => g.total !== null && g.total !== undefined).length;
        this.stats.passed = grades.filter(g => g.resultText && g.resultText !== 'راسب').length;
        this.stats.failed = grades.filter(g => g.resultText === 'راسب').length;

        const totals = grades.filter(g => g.total !== null).map(g => g.total);
        this.stats.average = totals.length > 0 ? totals.reduce((a, b) => a + b, 0) / totals.length : 0;
    }

    // ============================================================
    // 11. تحديث الواجهة (Refresh UI)
    // ============================================================
    refreshUI(tab) {
        if (tab === 'july') {
            const tbody = document.getElementById('julyGradesBody');
            if (tbody) {
                tbody.innerHTML = this.renderJulyRows();
            }
            const statsContainer = document.querySelector('#tab-july .stats-bar');
            if (statsContainer) {
                statsContainer.innerHTML = `
                    <div class="stat-item"><div class="stat-number">${this.stats.totalStudents}</div><div class="stat-label">👨‍🎓 إجمالي الطلاب</div></div>
                    <div class="stat-item"><div class="stat-number" style="color:#27AE60;">${this.stats.passed}</div><div class="stat-label">✅ ناجح</div></div>
                    <div class="stat-item"><div class="stat-number" style="color:#E74C3C;">${this.stats.failed}</div><div class="stat-label">❌ راسب</div></div>
                    <div class="stat-item"><div class="stat-number" style="color:#3498DB;">${this.stats.average.toFixed(1)}</div><div class="stat-label">📊 المعدل</div></div>
                `;
            }
            const footer = document.querySelector('.page-footer');
            if (footer) {
                footer.innerHTML = `<span><i class="fas fa-info-circle"></i> إجمالي ${this.grades.length} طالب</span><span>دور يوليو</span>`;
            }
        } else {
            const tbody = document.getElementById('octoberGradesBody');
            if (tbody) {
                tbody.innerHTML = this.renderOctoberRows();
            }
        }
    }

    // ============================================================
    // 12. عرض الصفحة الرئيسية
    // ============================================================
    async show() {
        try {
            console.log('🚀 GradeManagement.show() started');

            if (!this.api && !this.initClasses()) {
                this.container.innerHTML = `
                    <div class="empty-msg">
                        <i class="fas fa-exclamation-triangle"></i>
                        <h3>خطأ في التهيئة</h3>
                        <p>فشل تحميل النظام، يرجى تحديث الصفحة</p>
                    </div>
                `;
                return;
            }

            await this.loadDropdowns();

            if (this.academicYears.length > 0) {
                this.filters.academicYearId = this.academicYears[this.academicYears.length - 1]?.yearId || null;
                this.octoberFilters.academicYearId = this.filters.academicYearId;
            }

            if (this.specializations.length > 0) {
                this.filters.specializationId = this.specializations[0]?.specializationId || null;
                this.octoberFilters.specializationId = this.filters.specializationId;
            }

            if (this.levels.length > 0 && this.filters.specializationId) {
                const firstLevel = this.levels.find(l => l.specializationId === this.filters.specializationId);
                if (firstLevel) {
                    this.filters.levelId = firstLevel.levelId;
                    this.octoberFilters.levelId = firstLevel.levelId;
                }
            }

            if (this.subjects.length > 0 && this.filters.levelId) {
                const firstSubject = this.subjects.find(s => s.levelId === this.filters.levelId);
                if (firstSubject) {
                    this.filters.subjectId = firstSubject.subjectId;
                    this.octoberFilters.subjectId = firstSubject.subjectId;
                }
            }

            console.log('📋 الفلاتر الافتراضية:', this.filters);

            await this.loadGrades();

            const html = this.renderMainPage();
            this.container.innerHTML = html;
            this.attachEvents();
            this.populateDropdowns();

            console.log('✅ GradeManagement.show() completed');
            this._showToast('📊 تم تحميل إدارة الدرجات ( )', 'info');
        } catch (error) {
            console.error('❌ خطأ في show():', error);
            this.container.innerHTML = `
                <div class="empty-msg">
                    <i class="fas fa-exclamation-triangle"></i>
                    <h3>حدث خطأ</h3>
                    <p>${this.escapeHtml(error.message)}</p>
                </div>
            `;
        }
    }

    // ============================================================
    // 13. عرض الصفحة الرئيسية (HTML) - نسخة عرض فقط
    // مع تنسيق مطابق لصفحة الدكتور
    // ============================================================
    renderMainPage() {
        const stats = this.stats;
        const gradesHtml = this.renderJulyRows();

        // تحديد عدد الأعمدة بناءً على وجود مادة عملية
        const practicalColumn = this.hasPractical ? '<th>العملي</th>' : '';
        const practicalHeader = this.hasPractical ? 'عملي' : '';

        return `
            <div class="grade-management-page">
                <style>
                    /* ===== تنسيق مطابق لصفحة الدكتور ===== */
                    .grade-management-page {
                        padding: 20px;
                        background: linear-gradient(145deg, #F0F4F8 0%, #E8EEF5 100%);
                        border-radius: 16px;
                        font-family: 'Segoe UI', Tahoma, 'Cairo', sans-serif;
                        color: #1E1E2D;
                        min-height: 400px;
                    }

                    /* ===== رأس الصفحة ===== */
                    .page-header {
                        display: flex;
                        justify-content: space-between;
                        align-items: center;
                        margin-bottom: 24px;
                        flex-wrap: wrap;
                        gap: 16px;
                        background: white;
                        padding: 15px 25px;
                        border-radius: 12px;
                        box-shadow: 0 2px 12px rgba(74, 111, 165, 0.06);
                        border: 1px solid rgba(74, 111, 165, 0.06);
                    }
                    .page-header h2 {
                        font-size: 1.2rem;
                        font-weight: 700;
                        color: #1E1E2D;
                        margin: 0;
                        display: flex;
                        align-items: center;
                        gap: 10px;
                    }
                    .page-header h2 i {
                        color: #4A6FA5;
                    }
                    .view-only-badge {
                        background: #E8F0FE;
                        color: #4A6FA5;
                        padding: 4px 12px;
                        border-radius: 20px;
                        font-size: 0.75rem;
                        font-weight: 600;
                        display: inline-flex;
                        align-items: center;
                        gap: 6px;
                    }
                    .back-button {
                        background: rgba(74, 111, 165, 0.08);
                        color: #4A6FA5;
                        padding: 8px 18px;
                        border-radius: 40px;
                        border: 1px solid rgba(74, 111, 165, 0.12);
                        cursor: pointer;
                        font-size: 0.85rem;
                        font-weight: 600;
                        display: flex;
                        align-items: center;
                        gap: 8px;
                        transition: all 0.25s ease;
                    }
                    .back-button:hover {
                        background: #4A6FA5;
                        color: white;
                        transform: translateY(-1px);
                    }

                    /* ===== التبويبات ===== */
                    .tabs-container {
                        display: flex;
                        gap: 4px;
                        margin-bottom: 20px;
                        background: white;
                        border-radius: 12px 12px 0 0;
                        padding: 4px;
                        border: 1px solid rgba(74, 111, 165, 0.06);
                        border-bottom: none;
                        box-shadow: 0 2px 12px rgba(74, 111, 165, 0.04);
                    }
                    .tab-btn {
                        flex: 1;
                        padding: 12px 20px;
                        border: none;
                        border-radius: 8px 8px 0 0;
                        background: transparent;
                        color: #64748B;
                        font-weight: 600;
                        font-size: 0.9rem;
                        cursor: pointer;
                        transition: all 0.25s ease;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        gap: 8px;
                    }
                    .tab-btn:hover {
                        background: #F1F5F9;
                        color: #1E1E2D;
                    }
                    .tab-btn.active {
                        background: #E8F0FE;
                        color: #4A6FA5;
                        border-bottom: 3px solid #E8C84A;
                    }
                    .tab-content {
                        display: none;
                    }
                    .tab-content.active {
                        display: block;
                        animation: fadeIn 0.3s ease;
                    }
                    @keyframes fadeIn {
                        from { opacity: 0; transform: translateY(8px); }
                        to { opacity: 1; transform: translateY(0); }
                    }

                    /* ===== شريط الفلاتر ===== */
                    .filters-bar {
                        display: flex;
                        flex-wrap: wrap;
                        gap: 12px;
                        margin-bottom: 16px;
                        align-items: center;
                        background: white;
                        padding: 16px 20px;
                        border-radius: 0 0 12px 12px;
                        border: 1px solid rgba(74, 111, 165, 0.06);
                        border-top: none;
                        box-shadow: 0 2px 12px rgba(74, 111, 165, 0.04);
                    }
                    .filters-bar select {
                        padding: 8px 14px;
                        border: 2px solid #E2E8F0;
                        border-radius: 8px;
                        font-size: 0.85rem;
                        background: #F8FAFC;
                        transition: all 0.2s ease;
                        min-width: 120px;
                        height: 38px;
                        color: #1E1E2D;
                        cursor: pointer;
                    }
                    .filters-bar select:focus {
                        outline: none;
                        border-color: #4A6FA5;
                        box-shadow: 0 0 0 3px rgba(74, 111, 165, 0.08);
                    }
                    .filters-bar .search-wrapper {
                        display: flex;
                        align-items: center;
                        background: #F8FAFC;
                        border: 2px solid #E2E8F0;
                        border-radius: 8px;
                        padding: 0 12px;
                        flex: 1;
                        min-width: 200px;
                        transition: all 0.2s ease;
                        height: 38px;
                    }
                    .filters-bar .search-wrapper:focus-within {
                        border-color: #4A6FA5;
                        box-shadow: 0 0 0 3px rgba(74, 111, 165, 0.08);
                    }
                    .filters-bar .search-wrapper i {
                        color: #94A3B8;
                        margin-left: 8px;
                    }
                    .filters-bar .search-wrapper input {
                        border: none;
                        padding: 8px 0;
                        flex: 1;
                        outline: none;
                        font-size: 0.85rem;
                        background: transparent;
                        height: 34px;
                        color: #1E1E2D;
                    }
                    .filters-bar .search-wrapper input::placeholder {
                        color: #94A3B8;
                    }
                    .semester-group {
                        display: flex;
                        gap: 12px;
                        align-items: center;
                    }
                    .semester-group label {
                        display: flex;
                        align-items: center;
                        gap: 4px;
                        font-size: 0.85rem;
                        color: #475569;
                        cursor: pointer;
                    }
                    .semester-group input[type="radio"] {
                        width: 16px;
                        height: 16px;
                        accent-color: #E8C84A;
                        cursor: pointer;
                    }

                    /* ===== شريط الإحصائيات ===== */
                    .stats-bar {
                        display: grid;
                        grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
                        gap: 12px;
                        margin-bottom: 16px;
                    }
                    .stats-bar .stat-item {
                        background: white;
                        border-radius: 12px;
                        padding: 12px 16px;
                        text-align: center;
                        border: 1px solid rgba(74, 111, 165, 0.06);
                        box-shadow: 0 2px 12px rgba(74, 111, 165, 0.04);
                    }
                    .stats-bar .stat-item .stat-number {
                        font-size: 1.5rem;
                        font-weight: 700;
                        color: #1E1E2D;
                    }
                    .stats-bar .stat-item .stat-label {
                        font-size: 0.75rem;
                        color: #64748B;
                        margin-top: 4px;
                    }

                    /* ===== حاوية الجدول ===== */
                    .grades-table-container {
                        background: white;
                        border-radius: 12px;
                        overflow: auto;
                        box-shadow: 0 2px 12px rgba(74, 111, 165, 0.04);
                        border: 1px solid rgba(74, 111, 165, 0.06);
                        max-height: 600px;
                    }
                    .grades-table-container::-webkit-scrollbar {
                        width: 6px;
                        height: 6px;
                    }
                    .grades-table-container::-webkit-scrollbar-track {
                        background: #F1F5F9;
                        border-radius: 10px;
                    }
                    .grades-table-container::-webkit-scrollbar-thumb {
                        background: #E8C84A;
                        border-radius: 10px;
                    }
                    .grades-table-container::-webkit-scrollbar-thumb:hover {
                        background: #D4B040;
                    }

                    /* ===== الجدول ===== */
                    .grades-table {
                        width: 100%;
                        border-collapse: collapse;
                        font-size: 0.8rem;
                        min-width: 900px;
                    }
                    .grades-table thead {
                        background: linear-gradient(135deg, #4A6FA5, #6B8FC4);
                        position: sticky;
                        top: 0;
                        z-index: 10;
                    }
                    .grades-table th {
                        padding: 10px 12px;
                        text-align: center;
                        font-weight: 700;
                        color: #ffffff !important;
                        border-bottom: 2px solid #E8C84A;
                        white-space: nowrap;
                        border-left: 1px solid rgba(255, 255, 255, 0.08);
                    }
                    .grades-table th:last-child {
                        border-left: none;
                    }
                    .grades-table td {
                        padding: 8px 12px;
                        text-align: center;
                        border-bottom: 1px solid #E2E8F0;
                        vertical-align: middle;
                        color: #475569;
                    }
                    .grades-table tbody tr:hover td {
                        background: #F8FAFC;
                    }
                    .grades-table tbody tr:last-child td {
                        border-bottom: none;
                    }

                    /* ===== شارات الحالة ===== */
                    .status-badge {
                        display: inline-block;
                        padding: 2px 10px;
                        border-radius: 40px;
                        font-size: 0.7rem;
                        font-weight: 600;
                        min-width: 50px;
                    }
                    .status-pass {
                        background: #E3F5EC;
                        color: #2D7D5A;
                    }
                    .status-fail {
                        background: #FDE8E8;
                        color: #B33A3A;
                    }
                    .status-excellent {
                        background: #E3F5EC;
                        color: #2D7D5A;
                    }
                    .status-very-good {
                        background: #E8F0FE;
                        color: #4A6FA5;
                    }
                    .status-good {
                        background: #FEF6E0;
                        color: #8A6D2B;
                    }
                    .status-acceptable {
                        background: #FEF6E0;
                        color: #8A6D2B;
                    }

                    /* ===== شارات الفئة ===== */
                    .category-badge {
                        display: inline-block;
                        padding: 2px 8px;
                        border-radius: 12px;
                        font-size: 0.7rem;
                        font-weight: 500;
                    }
                    .category-badge.normal {
                        background: #E8F0FE;
                        color: #4A6FA5;
                    }
                    .category-badge.metkhallef {
                        background: #FEF6E0;
                        color: #8A6D2B;
                    }

                    /* ===== تذييل الصفحة ===== */
                    .page-footer {
                        margin-top: 16px;
                        padding: 12px 20px;
                        background: white;
                        border-radius: 12px;
                        border: 1px solid rgba(74, 111, 165, 0.06);
                        color: #64748B;
                        font-size: 0.85rem;
                        display: flex;
                        justify-content: space-between;
                        align-items: center;
                        flex-wrap: wrap;
                        gap: 8px;
                        box-shadow: 0 2px 12px rgba(74, 111, 165, 0.04);
                    }

                    /* ===== حالة فارغة ===== */
                    .empty-state {
                        text-align: center;
                        padding: 40px;
                        color: #94A3B8;
                    }
                    .empty-state i {
                        font-size: 3rem;
                        color: #CBD5E1;
                    }
                    .empty-state h3 {
                        margin: 10px 0 5px;
                        color: #64748B;
                    }

                    /* ===== استجابة للشاشات الصغيرة ===== */
                    @media (max-width: 768px) {
                        .grade-management-page { padding: 12px; }
                        .page-header { flex-direction: column; align-items: stretch; text-align: center; }
                        .filters-bar { flex-direction: column; }
                        .filters-bar .search-wrapper { min-width: 100%; }
                        .filters-bar select, .filters-bar input { width: 100%; min-width: unset; }
                        .stats-bar { grid-template-columns: repeat(2, 1fr); }
                        .grades-table { font-size: 0.7rem; min-width: 700px; }
                        .grades-table th, .grades-table td { padding: 4px 6px; }
                        .tab-btn { font-size: 0.75rem; padding: 8px 12px; }
                    }
                    @media (max-width: 480px) {
                        .stats-bar { grid-template-columns: 1fr 1fr; }
                        .grades-table { font-size: 0.6rem; min-width: 600px; }
                        .grades-table th, .grades-table td { padding: 3px 4px; }
                        .status-badge { font-size: 0.6rem; padding: 1px 6px; min-width: 30px; }
                        .category-badge { font-size: 0.6rem; padding: 1px 4px; }
                        .page-header h2 { font-size: 1rem; flex-wrap: wrap; justify-content: center; }
                    }

                    /* ===== دعم الوضع المظلم ===== */
                    @media (prefers-color-scheme: dark) {
                        .grade-management-page { background: linear-gradient(145deg, #142026 0%, #1A2A32 100%); }
                        .page-header { background: #1A2A32; border-color: rgba(255,255,255,0.04); }
                        .page-header h2 { color: #E8EEF5; }
                        .filters-bar { background: #1A2A32; border-color: rgba(255,255,255,0.04); }
                        .filters-bar select { background: #142026; border-color: #2D3B4A; color: #A8BCCE; }
                        .filters-bar select:focus { border-color: #E8C84A; }
                        .filters-bar .search-wrapper { background: #142026; border-color: #2D3B4A; }
                        .filters-bar .search-wrapper input { color: #A8BCCE; }
                        .filters-bar .search-wrapper input::placeholder { color: #6A7A8A; }
                        .semester-group label { color: #A8BCCE; }
                        .stats-bar .stat-item { background: #1A2A32; border-color: rgba(255,255,255,0.04); }
                        .stats-bar .stat-item .stat-number { color: #E8EEF5; }
                        .grades-table-container { background: #1A2A32; border-color: rgba(255,255,255,0.04); }
                        .grades-table thead { background: linear-gradient(135deg, #1A2A32, #2D3B4A); }
                        .grades-table th { color: #E8EEF5 !important; border-bottom-color: #E8C84A; }
                        .grades-table td { border-color: rgba(255,255,255,0.04); color: #A8BCCE; }
                        .grades-table tbody tr:hover td { background: rgba(255,255,255,0.02); }
                        .page-footer { background: #1A2A32; border-color: rgba(255,255,255,0.04); color: #A8BCCE; }
                        .tabs-container { background: #1A2A32; border-color: rgba(255,255,255,0.04); }
                        .tab-btn { color: #6A7A8A; }
                        .tab-btn:hover { background: rgba(255,255,255,0.02); color: #E8EEF5; }
                        .tab-btn.active { background: rgba(74, 111, 165, 0.15); color: #E8C84A; }
                        .view-only-badge { background: rgba(74, 111, 165, 0.2); color: #E8C84A; }
                        .back-button { border-color: rgba(232, 200, 74, 0.15); color: #E8C84A; }
                        .back-button:hover { background: #E8C84A; color: #1A2A32; }
                    }
                </style>

                <!-- ===== رأس الصفحة ===== -->
                <div class="page-header">
                    <h2>
                        <i class="fas fa-graduation-cap"></i>
                        إدارة الدرجات
                        <span class="view-only-badge"><i class="fas fa-eye"></i>  </span>
                    </h2>
                    <button class="back-button" id="backToAdminBtn">
                        <i class="fas fa-arrow-right"></i> رجوع
                    </button>
                </div>

                <!-- ===== التبويبات ===== -->
                <div class="tabs-container">
                    <button class="tab-btn active" data-tab="july">
                        <i class="fas fa-calendar-alt"></i> دور يوليو
                    </button>
                    <button class="tab-btn" data-tab="october">
                        <i class="fas fa-calendar-alt"></i> دور أكتوبر (تكميلي)
                    </button>
                </div>

                <!-- ===== تبويب يوليو ===== -->
                <div class="tab-content active" id="tab-july">
                    <!-- شريط الفلاتر -->
                    <div class="filters-bar">
                        <select id="julyYearId"><option value="">اختر السنة</option></select>
                        <select id="julySpecializationId"><option value="">اختر التخصص</option></select>
                        <select id="julyLevelId"><option value="">اختر المستوى</option></select>
                        <select id="julySubjectId"><option value="">اختر المادة</option></select>
                        <div class="semester-group">
                            <label><input type="radio" name="julySemester" value="first" checked> الفصل الأول</label>
                            <label><input type="radio" name="julySemester" value="second"> الفصل الثاني</label>
                        </div>
                        <select id="julyStudentType">
                            <option value="الكل">الكل</option>
                            <option value="عادي">عادي</option>
                            <option value="متخلف">متخلف</option>
                        </select>
                        <div class="search-wrapper">
                            <i class="fas fa-search"></i>
                            <input type="text" id="julySearch" placeholder="بحث باسم الطالب...">
                        </div>
                    </div>

                    <!-- الإحصائيات -->
                    <div class="stats-bar">
                        <div class="stat-item"><div class="stat-number">${stats.totalStudents}</div><div class="stat-label">👨‍🎓 إجمالي الطلاب</div></div>
                        <div class="stat-item"><div class="stat-number" style="color:#2D7D5A;">${stats.passed}</div><div class="stat-label">✅ ناجح</div></div>
                        <div class="stat-item"><div class="stat-number" style="color:#B33A3A;">${stats.failed}</div><div class="stat-label">❌ راسب</div></div>
                        <div class="stat-item"><div class="stat-number" style="color:#4A6FA5;">${stats.average.toFixed(1)}</div><div class="stat-label">📊 المعدل</div></div>
                    </div>

                    <!-- الجدول -->
                    <div class="grades-table-container">
                        <table class="grades-table">
                            <thead>
                                <tr>
                                    <th style="width:40px;">م</th>
                                    <th>الرقم الأكاديمي</th>
                                    <th>اسم الطالب</th>
                                    <th>النوع</th>
                                    <th>الحالة</th>
                                    <th>النصفي</th>
                                    <th>النهائي</th>
                                    ${this.hasPractical ? '<th>العملي</th>' : ''}
                                    <th>أعمال فصل</th>
                                    <th>المواظبة</th>
                                    <th>المجموع</th>
                                    <th>النتيجة</th>
                                </tr>
                            </thead>
                            <tbody id="julyGradesBody">
                                ${gradesHtml}
                            </tbody>
                        </table>
                    </div>
                </div>

                <!-- ===== تبويب أكتوبر ===== -->
                <div class="tab-content" id="tab-october">
                    <div class="filters-bar">
                        <select id="octoberYearId"><option value="">اختر السنة</option></select>
                        <select id="octoberSpecializationId"><option value="">اختر التخصص</option></select>
                        <select id="octoberLevelId"><option value="">اختر المستوى</option></select>
                        <select id="octoberSubjectId"><option value="">اختر المادة</option></select>
                        <div class="semester-group">
                            <label><input type="radio" name="octoberSemester" value="first" checked> الفصل الأول</label>
                            <label><input type="radio" name="octoberSemester" value="second"> الفصل الثاني</label>
                        </div>
                        <select id="octoberStudentType">
                            <option value="الكل">الكل</option>
                            <option value="عادي">عادي</option>
                            <option value="متخلف">متخلف</option>
                        </select>
                        <div class="search-wrapper">
                            <i class="fas fa-search"></i>
                            <input type="text" id="octoberSearch" placeholder="بحث...">
                        </div>
                    </div>

                    <div class="grades-table-container">
                        <table class="grades-table">
                            <thead>
                                <tr>
                                    <th style="width:40px;">م</th>
                                    <th>الرقم الأكاديمي</th>
                                    <th>اسم الطالب</th>
                                    <th>النوع</th>
                                    <th>الحالة</th>
                                    <th>درجة يوليو</th>
                                    <th>درجة أكتوبر</th>
                                    <th>النتيجة</th>
                                    <th>نوع المادة</th>
                                </tr>
                            </thead>
                            <tbody id="octoberGradesBody">
                                <tr><td colspan="9" style="text-align:center;padding:40px;color:#94A3B8;">اختر الفلاتر أولاً</td></tr>
                            </tbody>
                        </table>
                    </div>
                </div>

                <!-- ===== تذييل الصفحة ===== -->
                <div class="page-footer">
                    <span><i class="fas fa-info-circle"></i> إجمالي ${this.grades.length} طالب</span>
                    <span>دور يوليو</span>
                </div>
            </div>
        `;
    }

    // ============================================================
    // 14. عرض صفوف يوليو (نسخة عرض فقط)
    // ============================================================
    renderJulyRows() {
        if (this.grades.length === 0) {
            const colspan = this.hasPractical ? 12 : 11;
            return `
                <tr>
                    <td colspan="${colspan}" style="text-align:center;padding:40px;color:#94A3B8;">
                        <i class="fas fa-inbox" style="font-size:48px;color:#CBD5E1;display:block;margin-bottom:10px;"></i>
                        <p>لا توجد درجات</p>
                        <p style="font-size:13px;">الرجاء اختيار الفلاتر المناسبة</p>
                    </td>
                </tr>
            `;
        }

        return this.grades.map((grade, index) => {
            const resultClass = grade.resultText === 'راسب' ? 'status-fail' :
                grade.resultText === 'ممتاز' ? 'status-excellent' :
                    grade.resultText === 'جيد جداً' ? 'status-very-good' :
                        grade.resultText === 'جيد' ? 'status-good' :
                            grade.resultText === 'مقبول' ? 'status-acceptable' :
                                grade.resultText === 'ناجح' ? 'status-pass' : '';

            const categoryClass = grade.studentCategory === 'متخلف' ? 'metkhallef' : 'normal';

            // عرض الدرجات
            const midtermDisplay = grade.midtermTheoretical !== null ? grade.midtermTheoretical : '—';
            const finalDisplay = grade.finalTheoretical !== null ? grade.finalTheoretical : '—';
            const practicalDisplay = grade.practical !== null ? grade.practical : '—';
            const courseworkDisplay = grade.courseWork !== null ? grade.courseWork : '—';
            const attendanceDisplay = grade.attendance !== null ? grade.attendance : '—';
            const totalDisplay = grade.total !== null ? grade.total : '—';

            const totalColor = grade.total !== null ? (grade.total >= 60 ? '#2D7D5A' : '#B33A3A') : '#64748B';

            let practicalCell = '';
            if (this.hasPractical) {
                practicalCell = `<td>${practicalDisplay}</td>`;
            }

            return `
                <tr>
                    <td style="text-align:center;color:#94A3B8;">${index + 1}</td>
                    <td>${this.escapeHtml(grade.academicNumber || '')}</td>
                    <td>${this.escapeHtml(grade.studentName || '')}</td>
                    <td style="text-align:center;">
                        <span class="category-badge ${categoryClass}">${grade.studentCategory || 'عادي'}</span>
                    </td>
                    <td style="text-align:center;">
                        <span class="status-badge ${grade.resultStatus === 'ناجح' ? 'status-pass' : grade.resultStatus === 'راسب' ? 'status-fail' : ''}">
                            ${grade.resultStatus || '—'}
                        </span>
                    </td>
                    <td>${midtermDisplay}</td>
                    <td>${finalDisplay}</td>
                    ${practicalCell}
                    <td>${courseworkDisplay}</td>
                    <td>${attendanceDisplay}</td>
                    <td style="text-align:center;font-weight:700;color:${totalColor};">
                        ${totalDisplay}
                    </td>
                    <td style="text-align:center;">
                        <span class="status-badge ${resultClass}">${grade.resultText || '—'}</span>
                    </td>
                </tr>
            `;
        }).join('');
    }

    // ============================================================
    // 15. عرض صفوف أكتوبر (نسخة عرض فقط)
    // ============================================================
    renderOctoberRows() {
        if (this.octoberGrades.length === 0) {
            return `
                <tr>
                    <td colspan="9" style="text-align:center;padding:40px;color:#94A3B8;">
                        <i class="fas fa-inbox" style="font-size:48px;color:#CBD5E1;display:block;margin-bottom:10px;"></i>
                        <p>لا توجد درجات تكميلي</p>
                        <p style="font-size:13px;">الرجاء اختيار الفلاتر المناسبة</p>
                    </td>
                </tr>
            `;
        }

        return this.octoberGrades.map((grade, index) => {
            const resultClass = grade.resultText === 'ناجح' ? 'status-pass' :
                grade.resultText === 'راسب' ? 'status-fail' : '';
            const categoryClass = grade.studentCategory === 'متخلف' ? 'metkhallef' : 'normal';
            const subjectCategoryClass = grade.subjectCategory === 'حمل' ? 'metkhallef' : 'normal';

            const makeupDisplay = grade.makeupGrade !== null ? grade.makeupGrade : '—';

            return `
                <tr>
                    <td style="text-align:center;color:#94A3B8;">${index + 1}</td>
                    <td>${this.escapeHtml(grade.academicNumber || '')}</td>
                    <td>${this.escapeHtml(grade.studentName || '')}</td>
                    <td style="text-align:center;">
                        <span class="category-badge ${categoryClass}">${grade.studentCategory || 'عادي'}</span>
                    </td>
                    <td style="text-align:center;">
                        <span class="status-badge ${grade.resultStatus === 'ناجح' ? 'status-pass' : ''}">
                            ${grade.resultStatus || '—'}
                        </span>
                    </td>
                    <td style="text-align:center;font-weight:600;color:#B33A3A;">
                        ${grade.originalGrade !== null ? grade.originalGrade : '—'}
                    </td>
                    <td style="text-align:center;font-weight:600;">
                        ${makeupDisplay}
                    </td>
                    <td style="text-align:center;">
                        <span class="status-badge ${resultClass}">${grade.resultText || '—'}</span>
                    </td>
                    <td style="text-align:center;">
                        <span class="category-badge ${subjectCategoryClass}">${grade.subjectCategory || 'عادية'}</span>
                    </td>
                </tr>
            `;
        }).join('');
    }

    // ============================================================
    // 16. ملء القوائم المنسدلة
    // ============================================================
    populateDropdowns() {
        const yearSelects = ['julyYearId', 'octoberYearId'];
        const specSelects = ['julySpecializationId', 'octoberSpecializationId'];
        const levelSelects = ['julyLevelId', 'octoberLevelId'];
        const subjectSelects = ['julySubjectId', 'octoberSubjectId'];

        yearSelects.forEach(id => {
            const select = document.getElementById(id);
            if (select) {
                select.innerHTML = '<option value="">اختر السنة</option>';
                this.academicYears.forEach(y => {
                    const option = document.createElement('option');
                    option.value = y.yearId;
                    option.textContent = y.academicYear;
                    if (y.yearId === this.filters.academicYearId) option.selected = true;
                    select.appendChild(option);
                });
            }
        });

        specSelects.forEach(id => {
            const select = document.getElementById(id);
            if (select) {
                select.innerHTML = '<option value="">اختر التخصص</option>';
                this.specializations.forEach(s => {
                    const option = document.createElement('option');
                    option.value = s.specializationId;
                    option.textContent = s.specializationName;
                    if (s.specializationId === this.filters.specializationId) option.selected = true;
                    select.appendChild(option);
                });
            }
        });

        levelSelects.forEach(id => {
            const select = document.getElementById(id);
            if (select && this.filters.specializationId) {
                select.innerHTML = '<option value="">اختر المستوى</option>';
                const filtered = this.levels.filter(l => l.specializationId === this.filters.specializationId);
                filtered.forEach(l => {
                    const option = document.createElement('option');
                    option.value = l.levelId;
                    option.textContent = l.levelName;
                    if (l.levelId === this.filters.levelId) option.selected = true;
                    select.appendChild(option);
                });
            }
        });

        subjectSelects.forEach(id => {
            const select = document.getElementById(id);
            if (select && this.filters.levelId) {
                select.innerHTML = '<option value="">اختر المادة</option>';
                const filtered = this.subjects.filter(s => s.levelId === this.filters.levelId);
                filtered.forEach(s => {
                    const option = document.createElement('option');
                    option.value = s.subjectId;
                    option.textContent = s.subjectName;
                    if (s.subjectId === this.filters.subjectId) option.selected = true;
                    select.appendChild(option);
                });
            }
        });
    }

    // ============================================================
    // 17. ربط الأحداث
    // ============================================================
    attachEvents() {
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
                const tabId = btn.dataset.tab;
                document.getElementById(`tab-${tabId}`).classList.add('active');
                this.activeTab = tabId;
                this._loadTabData(tabId);
            });
        });

        this._attachFilterEvents('july', this.filters);
        this._attachFilterEvents('october', this.octoberFilters);

        document.getElementById('backToAdminBtn')?.addEventListener('click', () => this.goBack());
    }

    // ============================================================
    // 18. ربط أحداث الفلاتر
    // ============================================================
    _attachFilterEvents(tab, filters) {
        const prefix = tab === 'july' ? 'july' : 'october';
        const loadFn = tab === 'july' ? this.loadGrades.bind(this) : this.loadOctoberGrades.bind(this);
        const refreshFn = tab === 'july' ? this.refreshUI.bind(this, 'july') : this.refreshUI.bind(this, 'october');

        const updateFilters = () => {
            const yearEl = document.getElementById(`${prefix}YearId`);
            const specEl = document.getElementById(`${prefix}SpecializationId`);
            const levelEl = document.getElementById(`${prefix}LevelId`);
            const subjectEl = document.getElementById(`${prefix}SubjectId`);
            const typeEl = document.getElementById(`${prefix}StudentType`);
            const searchEl = document.getElementById(`${prefix}Search`);

            if (yearEl) filters.academicYearId = parseInt(yearEl.value) || null;
            if (specEl) filters.specializationId = parseInt(specEl.value) || null;
            if (levelEl) filters.levelId = parseInt(levelEl.value) || null;
            if (subjectEl) filters.subjectId = parseInt(subjectEl.value) || null;
            if (typeEl) filters.studentType = typeEl.value;
            if (searchEl) filters.searchText = searchEl.value;
        };

        const onFilterChange = async () => {
            updateFilters();
            if (tab === 'july') {
                const specId = filters.specializationId;
                const levelId = filters.levelId;
                if (specId) this._updateLevels(prefix, specId);
                if (levelId) this._updateSubjects(prefix, levelId);
                await loadFn();
                refreshFn();
            } else {
                const specId = filters.specializationId;
                const levelId = filters.levelId;
                if (specId) this._updateLevels(prefix, specId);
                if (levelId) this._updateSubjects(prefix, levelId);
                await loadFn();
                refreshFn();
            }
        };

        const filterIds = [`${prefix}YearId`, `${prefix}SpecializationId`, `${prefix}LevelId`, `${prefix}SubjectId`, `${prefix}StudentType`];
        filterIds.forEach(id => {
            const el = document.getElementById(id);
            if (el) {
                el.addEventListener('change', onFilterChange);
            }
        });

        document.querySelectorAll(`input[name="${prefix}Semester"]`).forEach(radio => {
            radio.addEventListener('change', () => {
                filters.semester = radio.value === 'second';
                onFilterChange();
            });
        });

        const searchEl = document.getElementById(`${prefix}Search`);
        if (searchEl) {
            let timeout;
            searchEl.addEventListener('input', () => {
                clearTimeout(timeout);
                timeout = setTimeout(() => {
                    filters.searchText = searchEl.value;
                    loadFn().then(refreshFn);
                }, 400);
            });
        }
    }

    // ============================================================
    // 19. تحديث المستويات والمواد
    // ============================================================
    _updateLevels(prefix, specId) {
        const levelSelect = document.getElementById(`${prefix}LevelId`);
        if (!levelSelect) return;
        const currentVal = levelSelect.value;
        levelSelect.innerHTML = '<option value="">اختر المستوى</option>';
        const filtered = this.levels.filter(l => l.specializationId === specId);
        filtered.forEach(l => {
            const opt = document.createElement('option');
            opt.value = l.levelId;
            opt.textContent = l.levelName;
            levelSelect.appendChild(opt);
        });
        if (currentVal && filtered.some(l => l.levelId == currentVal)) {
            levelSelect.value = currentVal;
        }
    }

    _updateSubjects(prefix, levelId) {
        const subjectSelect = document.getElementById(`${prefix}SubjectId`);
        if (!subjectSelect) return;
        const currentVal = subjectSelect.value;
        subjectSelect.innerHTML = '<option value="">اختر المادة</option>';
        const filtered = this.subjects.filter(s => s.levelId === levelId);
        filtered.forEach(s => {
            const opt = document.createElement('option');
            opt.value = s.subjectId;
            opt.textContent = s.subjectName;
            subjectSelect.appendChild(opt);
        });
        if (currentVal && filtered.some(s => s.subjectId == currentVal)) {
            subjectSelect.value = currentVal;
        }
    }

    // ============================================================
    // 20. تحميل بيانات التبويب
    // ============================================================
    _loadTabData(tab) {
        if (tab === 'july') {
            this.loadGrades().then(() => this.refreshUI('july'));
        } else {
            this.loadOctoberGrades().then(() => this.refreshUI('october'));
        }
    }

    // ============================================================
    // 21. دوال مساعدة للرسائل
    // ============================================================
    _showError(message, type = 'error') {
        if (typeof showErrorMessage === 'function') {
            showErrorMessage(message, type);
        } else {
            console.error(message);
            alert(message);
        }
    }

    _showToast(message, type = 'success') {
        if (typeof showToast === 'function') {
            showToast(message, type);
        } else {
            console.log(message);
        }
    }

    _showWarning(message) {
        if (typeof showErrorMessage === 'function') {
            showErrorMessage(message, 'warning');
        } else {
            console.warn(message);
            alert(message);
        }
    }

    _showInfo(message) {
        if (typeof showErrorMessage === 'function') {
            showErrorMessage(message, 'info');
        } else {
            console.log(message);
        }
    }

    // ============================================================
    // 22. دوال مساعدة أخرى
    // ============================================================
    escapeHtml(str) {
        if (!str) return '';
        return String(str).replace(/[&<>"]/g, function (m) {
            if (m === '&') return '&amp;';
            if (m === '<') return '&lt;';
            if (m === '>') return '&gt;';
            if (m === '"') return '&quot;';
            return m;
        });
    }

    goBack() {
        const container = document.getElementById('dynamicContent');
        container.innerHTML = `
            <div class="admin-permissions-container">
                <style>
                    .admin-permissions-container { padding: 20px; background: #F8FAFC; border-radius: 16px; }
                    .admin-permissions-container h2 { font-size: 24px; font-weight: 700; color: #0A2647; margin-bottom: 20px; }
                    .admin-permissions-container h2 i { color: #FFB800; }
                    .admin-cards-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px; margin-top: 20px; }
                    .admin-action-card { background: white; border-radius: 16px; padding: 24px; text-align: center; cursor: pointer; transition: all 0.2s ease; box-shadow: 0 2px 8px rgba(0,0,0,0.06); border: 1px solid #E2E8F0; }
                    .admin-action-card:hover { transform: translateY(-4px); box-shadow: 0 8px 24px rgba(0,0,0,0.12); border-color: #FFB800; }
                    .admin-action-card i { font-size: 36px; color: #FFB800; margin-bottom: 12px; }
                    .admin-action-card h3 { font-size: 16px; color: #0A2647; margin: 0 0 6px 0; }
                    .admin-action-card p { font-size: 13px; color: #64748B; margin: 0; }
                    @media (max-width: 768px) { .admin-cards-grid { grid-template-columns: 1fr 1fr; } }
                    @media (max-width: 480px) { .admin-cards-grid { grid-template-columns: 1fr; } }
                </style>
                <h2><i class="fas fa-user-shield"></i> الإدارة والصلاحيات</h2>
                <div class="admin-cards-grid">
                    <div class="admin-action-card" data-action="add-student"><i class="fas fa-user-plus"></i><h3>إضافة طالب</h3><p>إضافة طالب جديد إلى النظام</p></div>
                    <div class="admin-action-card" data-action="manage-subjects"><i class="fas fa-book"></i><h3>إدارة المواد</h3><p>إضافة وتعديل المواد الدراسية</p></div>
                    <div class="admin-action-card" data-action="manage-fees"><i class="fas fa-coins"></i><h3>إدارة الرسوم</h3><p>تحديد الرسوم الدراسية</p></div>
                    <div class="admin-action-card" data-action="user-management"><i class="fas fa-users-cog"></i><h3>إدارة المستخدمين</h3><p>إدارة حسابات المستخدمين</p></div>
                    <div class="admin-action-card" data-action="library"><i class="fas fa-book"></i><h3>المكتبة الرقمية</h3><p>إدارة كتب المكتبة</p></div>
                    <div class="admin-action-card" data-action="grade-management"><i class="fas fa-graduation-cap"></i><h3>إدارة الدرجات</h3><p>إدارة درجات الطلاب</p></div>
                </div>
            </div>
        `;

        container.querySelectorAll('.admin-action-card').forEach(card => {
            card.addEventListener('click', async () => {
                const action = card.getAttribute('data-action');
                if (action === 'add-student' && typeof AddStudent !== 'undefined') new AddStudent().show();
                else if (action === 'manage-subjects' && typeof ManageSubjects !== 'undefined') new ManageSubjects().show();
                else if (action === 'manage-fees' && typeof ManageFees !== 'undefined') new ManageFees().show();
                else if (action === 'user-management' && typeof UserManagement !== 'undefined') new UserManagement().show();
                else if (action === 'library' && typeof Library !== 'undefined') new Library().show();
                else if (action === 'grade-management' && typeof GradeManagement !== 'undefined') new GradeManagement().show();
                else {
                    this._showToast('⚠️ هذه الميزة غير متاحة حالياً', 'warning');
                }
            });
        });

        this._showToast('📋 تم العودة إلى لوحة الإدارة', 'info');
    }
}

// ============================================================
// تصدير الكلاس
// ============================================================
if (typeof module !== 'undefined' && module.exports) {
    module.exports = GradeManagement;
}

if (typeof window !== 'undefined') {
    window.GradeManagement = GradeManagement;
    console.log('✅ GradeManagement (View-Only with Doctor styling) loaded successfully');
}