/**
 * ============================================================
 * DashboardStatistics - كلاس لوحة الإحصائيات والرسوم البيانية
 * ============================================================
 * هذا الكلاس يرسم الرسوم البيانية باستخدام SVG فقط
 * بدون الحاجة لتحميل أي مكتبة خارجية
 * ============================================================
 */

class DashboardStatistics {
    constructor() {
        this.api = null;
        this.auth = null;
        this.container = document.getElementById('dynamicContent');
        this.isInitialized = false;
        this.stats = {
            students: { total: 0, byGender: {}, bySpecialization: {}, byLevel: {}, byStatus: {} },
            fees: { totalDue: 0, totalPaid: 0, totalRemaining: 0, byStatus: { paid: 0, partial: 0, unpaid: 0 } },
            grades: { total: 0, byResult: { 'ممتاز': 0, 'جيد جداً': 0, 'جيد': 0, 'مقبول': 0, 'راسب': 0 }, average: 0 },
            attendance: { total: 0, averagePresent: 0, averageAbsent: 0 },
            graduation: { total: 0, byYear: {}, byRating: { 'ممتاز': 0, 'جيد جداً': 0, 'جيد': 0, 'مقبول': 0 } },
            subjects: { total: 0, byType: {} },
            library: { total: 0, byType: {}, bySpecialization: {} },
            teachers: { total: 0 }
        };
        this.loading = false;
        this.dataLoaded = false;
        // 🌸 ألوان فاتحة وناعمة
        this.colors = ['#E8C84A', '#6B8FC4', '#4AFA5A', '#B33A3A', '#8A6D2B', '#F5E6A3', '#E8EEF5', '#10B981'];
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
            } else {
                throw new Error('AuthManager غير موجود');
            }

            this.isInitialized = true;
            return true;
        } catch (error) {
            console.error('خطأ في تهيئة الكلاسات:', error);
            if (typeof showErrorMessage === 'function') {
                showErrorMessage('❌ فشل تهيئة النظام: ' + error.message);
            }
            return false;
        }
    }

    // ============================================================
    // 2. تحميل البيانات من قاعدة البيانات
    // ============================================================
    async loadAllData() {
        try {
            if (!this.api) {
                if (!this.initClasses()) return false;
            }

            this.loading = true;

            const endpoints = {
                students: this.api.get('/students').catch(() => []),
                feesDue: this.api.get('/fees/due').catch(() => []),
                feesPaid: this.api.get('/fees/paid').catch(() => []),
                grades: this.api.get('/grades').catch(() => []),
                attendance: this.api.get('/attendance').catch(() => []),
                graduation: this.api.get('/graduation').catch(() => []),
                subjects: this.api.get('/subjects').catch(() => []),
                library: this.api.get('/library').catch(() => []),
                teachers: this.api.get('/doctors').catch(() => []),
                specializations: this.api.get('/specializations').catch(() => []),
                levels: this.api.get('/levels').catch(() => []),
                academicPaths: this.api.get('/academicpaths').catch(() => [])
            };

            const results = await Promise.all(Object.values(endpoints));

            const [
                students,
                feesDue,
                feesPaid,
                grades,
                attendance,
                graduation,
                subjects,
                library,
                teachers,
                specializations,
                levels,
                academicPaths
            ] = results;

            this.processStudentsData(students || [], specializations || [], levels || [], academicPaths || []);
            this.processFeesData(feesDue || [], feesPaid || []);
            this.processGradesData(grades || []);
            this.processAttendanceData(attendance || []);
            this.processGraduationData(graduation || []);
            this.processSubjectsData(subjects || []);
            this.processLibraryData(library || []);
            this.processTeachersData(teachers || []);

            this.dataLoaded = true;
            this.loading = false;
            return true;
        } catch (error) {
            console.error('خطأ في تحميل البيانات:', error);
            this.loading = false;
            return false;
        }
    }

    // ============================================================
    // 3-10. دوال معالجة البيانات
    // ============================================================
    processStudentsData(students, specializations, levels, academicPaths) {
        this.stats.students.total = students.length || 0;
        this.stats.students.byGender = {
            'ذكر': students.filter(s => s.gender === 'ذكر' || s.gender === 'Male').length || 0,
            'أنثى': students.filter(s => s.gender === 'أنثى' || s.gender === 'Female').length || 0
        };
        const specMap = {};
        specializations.forEach(s => { specMap[s.specializationId] = s.specializationName; });
        this.stats.students.bySpecialization = {};
        (academicPaths || []).forEach(p => {
            const name = specMap[p.specializationId] || 'غير محدد';
            this.stats.students.bySpecialization[name] = (this.stats.students.bySpecialization[name] || 0) + 1;
        });
        const levelMap = {};
        levels.forEach(l => { levelMap[l.levelId] = l.levelName; });
        this.stats.students.byLevel = {};
        (academicPaths || []).forEach(p => {
            const name = levelMap[p.levelId] || 'غير محدد';
            this.stats.students.byLevel[name] = (this.stats.students.byLevel[name] || 0) + 1;
        });
        this.stats.students.byStatus = {
            'نشط': students.filter(s => s.studentStatus === 'نشط' || s.studentStatus === 'Active').length || 0,
            'موقوف': students.filter(s => s.studentStatus === 'موقوف' || s.studentStatus === 'Suspended').length || 0,
            'متخرج': students.filter(s => s.studentStatus === 'متخرج' || s.studentStatus === 'Graduated').length || 0,
            'منقطع': students.filter(s => s.studentStatus === 'منقطع' || s.studentStatus === 'Dropped').length || 0
        };
    }

    processFeesData(feesDue, feesPaid) {
        const totalDue = feesDue.reduce((sum, f) => sum + (f.amount || 0), 0);
        const totalPaid = feesPaid.reduce((sum, f) => sum + (f.installmentAmount || 0), 0);
        this.stats.fees.totalDue = totalDue || 0;
        this.stats.fees.totalPaid = totalPaid || 0;
        this.stats.fees.totalRemaining = (totalDue - totalPaid) || 0;
        let paid = 0, partial = 0, unpaid = 0;
        feesDue.forEach(f => {
            const paidAmount = feesPaid.filter(p => p.dueId === f.dueId).reduce((s, p) => s + (p.installmentAmount || 0), 0);
            if (paidAmount >= (f.amount || 0)) paid++;
            else if (paidAmount > 0) partial++;
            else unpaid++;
        });
        this.stats.fees.byStatus = { paid, partial, unpaid };
    }

    processGradesData(grades) {
        this.stats.grades.total = grades.length || 0;
        this.stats.grades.byResult = {
            'ممتاز': grades.filter(g => g.resultText === 'ممتاز' || g.total >= 90).length || 0,
            'جيد جداً': grades.filter(g => g.resultText === 'جيد جداً' || (g.total >= 80 && g.total < 90)).length || 0,
            'جيد': grades.filter(g => g.resultText === 'جيد' || (g.total >= 70 && g.total < 80)).length || 0,
            'مقبول': grades.filter(g => g.resultText === 'مقبول' || (g.total >= 60 && g.total < 70)).length || 0,
            'راسب': grades.filter(g => g.resultText === 'راسب' || g.total < 60).length || 0
        };
        const totalGrades = grades.reduce((sum, g) => sum + (g.total || 0), 0);
        this.stats.grades.average = grades.length > 0 ? (totalGrades / grades.length) : 0;
    }

    processAttendanceData(attendance) {
        this.stats.attendance.total = attendance.length || 0;
        const totalPresent = attendance.reduce((sum, a) => sum + (a.daysPresent || 0), 0);
        const totalAbsent = attendance.reduce((sum, a) => sum + (a.daysAbsent || 0), 0);
        const totalDays = totalPresent + totalAbsent;
        this.stats.attendance.averagePresent = totalDays > 0 ? (totalPresent / totalDays) * 100 : 0;
        this.stats.attendance.averageAbsent = totalDays > 0 ? (totalAbsent / totalDays) * 100 : 0;
    }

    processGraduationData(graduation) {
        this.stats.graduation.total = graduation.length || 0;
        this.stats.graduation.byYear = {};
        graduation.forEach(g => {
            const year = g.graduationYear || 'غير محدد';
            this.stats.graduation.byYear[year] = (this.stats.graduation.byYear[year] || 0) + 1;
        });
        this.stats.graduation.byRating = {
            'ممتاز': graduation.filter(g => g.overallRating === 'ممتاز').length || 0,
            'جيد جداً': graduation.filter(g => g.overallRating === 'جيد جداً').length || 0,
            'جيد': graduation.filter(g => g.overallRating === 'جيد').length || 0,
            'مقبول': graduation.filter(g => g.overallRating === 'مقبول').length || 0
        };
    }

    processSubjectsData(subjects) {
        this.stats.subjects.total = subjects.length || 0;
        this.stats.subjects.byType = {};
        subjects.forEach(s => {
            const type = s.subjectType || 'نظري';
            this.stats.subjects.byType[type] = (this.stats.subjects.byType[type] || 0) + 1;
        });
    }

    processLibraryData(library) {
        this.stats.library.total = library.length || 0;
        this.stats.library.byType = {};
        library.forEach(b => {
            const type = b.bookType || 'كتاب';
            this.stats.library.byType[type] = (this.stats.library.byType[type] || 0) + 1;
        });
        this.stats.library.bySpecialization = {};
        library.forEach(b => {
            const spec = b.specialization?.specializationName || b.specializationName || 'غير محدد';
            this.stats.library.bySpecialization[spec] = (this.stats.library.bySpecialization[spec] || 0) + 1;
        });
    }

    processTeachersData(teachers) {
        this.stats.teachers.total = teachers.length || 0;
    }

    // ============================================================
    // 11. عرض الصفحة الرئيسية - بألوان فاتحة
    // ============================================================
    async show() {
        try {
            if (!this.api && !this.initClasses()) {
                this.container.innerHTML = `
                    <div class="empty-msg" style="background: var(--um-bg-white); border-radius: var(--um-radius-lg); padding: 40px; text-align: center; border: 1px solid rgba(74,111,165,0.04);">
                        <i class="fas fa-exclamation-triangle" style="color: var(--um-primary-gold); font-size: 48px;"></i>
                        <h3 style="color: var(--um-gray-700);">خطأ في التهيئة</h3>
                        <p style="color: var(--um-gray-500);">فشل تحميل النظام، يرجى تحديث الصفحة</p>
                    </div>
                `;
                return;
            }

            await this.loadAllData();

            if (!this.dataLoaded) {
                this.container.innerHTML = `
                    <div class="empty-msg" style="background: var(--um-bg-white); border-radius: var(--um-radius-lg); padding: 40px; text-align: center; border: 1px solid rgba(74,111,165,0.04);">
                        <i class="fas fa-exclamation-triangle" style="color: var(--um-primary-gold); font-size: 48px;"></i>
                        <h3 style="color: var(--um-gray-700);">فشل تحميل البيانات</h3>
                        <p style="color: var(--um-gray-500);">تعذر الاتصال بالخادم</p>
                        <button class="btn btn-primary" onclick="location.reload()" style="margin-top:15px; background: linear-gradient(135deg, var(--um-primary-light), var(--um-primary-soft)); color: white; padding: 8px 18px; border-radius: var(--um-radius); border: none; cursor: pointer; font-size: 14px; display: flex; align-items: center; gap: 8px;">
                            <i class="fas fa-sync"></i> إعادة المحاولة
                        </button>
                    </div>
                `;
                return;
            }

            const html = this.renderMainPage();
            this.container.innerHTML = html;
            this.attachEvents();

            // رسم الرسوم البيانية باستخدام SVG
            this.renderAllCharts();

            if (typeof showToast === 'function') {
                showToast('📊 تم تحميل لوحة الإحصائيات بنجاح', 'info');
            }
        } catch (error) {
            console.error('خطأ في عرض لوحة الإحصائيات:', error);
            this.container.innerHTML = `
                <div class="empty-msg" style="background: var(--um-bg-white); border-radius: var(--um-radius-lg); padding: 40px; text-align: center; border: 1px solid rgba(74,111,165,0.04);">
                    <i class="fas fa-exclamation-triangle" style="color: var(--um-primary-gold); font-size: 48px;"></i>
                    <h3 style="color: var(--um-gray-700);">حدث خطأ</h3>
                    <p style="color: var(--um-gray-500);">فشل تحميل لوحة الإحصائيات: ${error.message}</p>
                </div>
            `;
        }
    }

    // ============================================================
    // 12. عرض الصفحة الرئيسية مع SVG Charts - بألوان فاتحة
    // ============================================================
    renderMainPage() {
        return `
            <div class="dashboard-stats-page" style="padding: 20px; background: var(--um-bg-page); border-radius: var(--um-radius-lg); border: 1px solid rgba(74,111,165,0.04);">
                <style>
                    .dashboard-stats-page .page-header {
                        display: flex;
                        justify-content: space-between;
                        align-items: center;
                        margin-bottom: 24px;
                        flex-wrap: wrap;
                        gap: 16px;
                    }
                    .dashboard-stats-page .page-header h2 {
                        font-size: 24px;
                        font-weight: 700;
                        color: var(--um-gray-700);
                        margin: 0;
                    }
                    .dashboard-stats-page .page-header h2 i {
                        color: var(--um-primary-gold);
                    }
                    .dashboard-stats-page .back-button {
                        background: linear-gradient(135deg, var(--um-primary-light), var(--um-primary-soft));
                        color: white;
                        padding: 8px 18px;
                        border-radius: var(--um-radius);
                        border: none;
                        cursor: pointer;
                        font-size: 14px;
                        display: flex;
                        align-items: center;
                        gap: 8px;
                        transition: var(--um-transition);
                    }
                    .dashboard-stats-page .back-button:hover {
                        background: var(--um-primary-gold);
                        color: var(--um-gray-700);
                        transform: translateY(-1px);
                    }
                    .dashboard-stats-page .refresh-button {
                        background: var(--um-success);
                        color: white;
                        padding: 8px 18px;
                        border-radius: var(--um-radius);
                        border: none;
                        cursor: pointer;
                        font-size: 14px;
                        display: flex;
                        align-items: center;
                        gap: 8px;
                        transition: var(--um-transition);
                    }
                    .dashboard-stats-page .refresh-button:hover {
                        background: #236B4E;
                        transform: translateY(-1px);
                    }
                    .dashboard-stats-page .stats-summary-grid {
                        display: grid;
                        grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
                        gap: 15px;
                        margin-bottom: 25px;
                    }
                    .dashboard-stats-page .stats-summary-grid .stat-card {
                        background: var(--um-bg-white);
                        border-radius: var(--um-radius-lg);
                        padding: 18px 20px;
                        border: 1px solid rgba(74,111,165,0.04);
                        box-shadow: var(--um-shadow-sm);
                        text-align: center;
                        transition: var(--um-transition);
                    }
                    .dashboard-stats-page .stats-summary-grid .stat-card:hover {
                        transform: translateY(-2px);
                        box-shadow: var(--um-shadow);
                    }
                    .dashboard-stats-page .stats-summary-grid .stat-card .stat-icon {
                        font-size: 28px;
                        margin-bottom: 4px;
                    }
                    .dashboard-stats-page .stats-summary-grid .stat-card .stat-number {
                        font-size: 24px;
                        font-weight: 700;
                        color: var(--um-gray-700);
                    }
                    .dashboard-stats-page .stats-summary-grid .stat-card .stat-label {
                        font-size: 12px;
                        color: var(--um-gray-500);
                    }
                    .dashboard-stats-page .charts-grid {
                        display: grid;
                        grid-template-columns: repeat(auto-fit, minmax(350px, 1fr));
                        gap: 20px;
                        margin-top: 20px;
                    }
                    .dashboard-stats-page .chart-card {
                        background: var(--um-bg-white);
                        border-radius: var(--um-radius-lg);
                        padding: 16px;
                        border: 1px solid rgba(74,111,165,0.04);
                        box-shadow: var(--um-shadow-sm);
                    }
                    .dashboard-stats-page .chart-card .chart-title {
                        font-size: 15px;
                        font-weight: 600;
                        color: var(--um-gray-700);
                        margin-bottom: 10px;
                        text-align: center;
                    }
                    .dashboard-stats-page .chart-card .chart-title i {
                        color: var(--um-primary-gold);
                    }
                    .dashboard-stats-page .chart-container {
                        width: 100%;
                        display: flex;
                        flex-direction: column;
                        align-items: center;
                    }
                    .dashboard-stats-page .chart-container svg {
                        max-width: 100%;
                        height: auto;
                    }
                    .dashboard-stats-page .chart-legend {
                        display: flex;
                        flex-wrap: wrap;
                        gap: 8px;
                        margin-top: 10px;
                        justify-content: center;
                    }
                    .dashboard-stats-page .chart-legend .legend-item {
                        display: flex;
                        align-items: center;
                        gap: 6px;
                        font-size: 11px;
                        color: var(--um-gray-600);
                    }
                    .dashboard-stats-page .chart-legend .legend-item .color-box {
                        width: 14px;
                        height: 14px;
                        border-radius: 4px;
                        flex-shrink: 0;
                    }
                    .dashboard-stats-page .stats-details-grid {
                        display: grid;
                        grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
                        gap: 20px;
                        margin-top: 20px;
                    }
                    .dashboard-stats-page .detail-card {
                        background: var(--um-bg-white);
                        border-radius: var(--um-radius-lg);
                        padding: 16px 18px;
                        border: 1px solid rgba(74,111,165,0.04);
                    }
                    .dashboard-stats-page .detail-card h4 {
                        font-size: 14px;
                        font-weight: 600;
                        color: var(--um-gray-700);
                        margin: 0 0 10px 0;
                    }
                    .dashboard-stats-page .detail-card h4 i {
                        color: var(--um-primary-gold);
                    }
                    .dashboard-stats-page .detail-card .detail-row {
                        display: flex;
                        justify-content: space-between;
                        padding: 5px 0;
                        border-bottom: 1px solid var(--um-border);
                        font-size: 13px;
                    }
                    .dashboard-stats-page .detail-card .detail-row:last-child {
                        border-bottom: none;
                    }
                    .dashboard-stats-page .detail-card .detail-row .label {
                        color: var(--um-gray-500);
                    }
                    .dashboard-stats-page .detail-card .detail-row .value {
                        font-weight: 500;
                        color: var(--um-gray-700);
                    }
                    .dashboard-stats-page .chart-empty {
                        text-align: center;
                        padding: 30px;
                        color: var(--um-gray-400);
                        font-size: 14px;
                    }
                    .dashboard-stats-page .chart-empty i {
                        font-size: 30px;
                        color: var(--um-gray-300);
                        display: block;
                        margin-bottom: 8px;
                    }
                    @media (max-width: 768px) {
                        .dashboard-stats-page .charts-grid {
                            grid-template-columns: 1fr;
                        }
                        .dashboard-stats-page .stats-summary-grid {
                            grid-template-columns: repeat(2, 1fr);
                        }
                        .dashboard-stats-page .stats-details-grid {
                            grid-template-columns: 1fr;
                        }
                    }
                </style>

                <div class="page-header">
                    <h2><i class="fas fa-chart-pie"></i> لوحة الإحصائيات والرسوم البيانية</h2>
                    <div style="display: flex; gap: 10px;">
                        <button class="refresh-button" id="refreshStatsBtn">
                            <i class="fas fa-sync"></i> تحديث
                        </button>
                        <button class="back-button" id="backToAdminBtn">
                            <i class="fas fa-arrow-right"></i> رجوع
                        </button>
                    </div>
                </div>

                <!-- البطاقات الإحصائية السريعة -->
                <div class="stats-summary-grid">
                    <div class="stat-card">
                        <div class="stat-icon">👨‍🎓</div>
                        <div class="stat-number">${this.stats.students.total}</div>
                        <div class="stat-label">إجمالي الطلاب</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-icon">💰</div>
                        <div class="stat-number">${this.stats.fees.totalDue.toFixed(0)}</div>
                        <div class="stat-label">إجمالي الرسوم</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-icon">✅</div>
                        <div class="stat-number">${this.stats.fees.totalPaid.toFixed(0)}</div>
                        <div class="stat-label">المدفوعات</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-icon">📚</div>
                        <div class="stat-number">${this.stats.subjects.total}</div>
                        <div class="stat-label">إجمالي المواد</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-icon">📖</div>
                        <div class="stat-number">${this.stats.library.total}</div>
                        <div class="stat-label">كتب المكتبة</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-icon">👨‍🏫</div>
                        <div class="stat-number">${this.stats.teachers.total}</div>
                        <div class="stat-label">عدد المدرسين</div>
                    </div>
                </div>

                <!-- الرسوم البيانية -->
                <div class="charts-grid">
                    <div class="chart-card">
                        <div class="chart-title"><i class="fas fa-chart-pie"></i> توزيع الطلاب حسب التخصص</div>
                        <div class="chart-container" id="chartSpecialization"></div>
                    </div>
                    <div class="chart-card">
                        <div class="chart-title"><i class="fas fa-chart-bar"></i> توزيع الطلاب حسب المستوى</div>
                        <div class="chart-container" id="chartLevel"></div>
                    </div>
                    <div class="chart-card">
                        <div class="chart-title"><i class="fas fa-coins"></i> حالة الرسوم الدراسية</div>
                        <div class="chart-container" id="chartFeesStatus"></div>
                    </div>
                    <div class="chart-card">
                        <div class="chart-title"><i class="fas fa-star"></i> توزيع الدرجات حسب التقدير</div>
                        <div class="chart-container" id="chartGrades"></div>
                    </div>
                    <div class="chart-card">
                        <div class="chart-title"><i class="fas fa-calendar-check"></i> نسبة الحضور والغياب</div>
                        <div class="chart-container" id="chartAttendance"></div>
                    </div>
                    <div class="chart-card">
                        <div class="chart-title"><i class="fas fa-venus-mars"></i> توزيع الطلاب حسب الجنس</div>
                        <div class="chart-container" id="chartGender"></div>
                    </div>
                    <div class="chart-card">
                        <div class="chart-title"><i class="fas fa-book"></i> توزيع الكتب حسب النوع</div>
                        <div class="chart-container" id="chartLibrary"></div>
                    </div>
                    <div class="chart-card">
                        <div class="chart-title"><i class="fas fa-user-graduate"></i> حالة الطلاب</div>
                        <div class="chart-container" id="chartStudentStatus"></div>
                    </div>
                </div>

                <!-- التفاصيل الإضافية -->
                <div class="stats-details-grid">
                    <div class="detail-card">
                        <h4><i class="fas fa-coins"></i> تفاصيل الرسوم</h4>
                        <div class="detail-row"><span class="label">إجمالي المستحق</span><span class="value">${this.stats.fees.totalDue.toFixed(2)} ريال</span></div>
                        <div class="detail-row"><span class="label">إجمالي المدفوع</span><span class="value" style="color:var(--um-success);">${this.stats.fees.totalPaid.toFixed(2)} ريال</span></div>
                        <div class="detail-row"><span class="label">إجمالي المتبقي</span><span class="value" style="color:var(--um-danger);">${this.stats.fees.totalRemaining.toFixed(2)} ريال</span></div>
                        <div class="detail-row"><span class="label">مدفوعة بالكامل</span><span class="value">${this.stats.fees.byStatus.paid || 0}</span></div>
                        <div class="detail-row"><span class="label">مدفوعة جزئياً</span><span class="value">${this.stats.fees.byStatus.partial || 0}</span></div>
                        <div class="detail-row"><span class="label">غير مدفوعة</span><span class="value" style="color:var(--um-danger);">${this.stats.fees.byStatus.unpaid || 0}</span></div>
                    </div>
                    <div class="detail-card">
                        <h4><i class="fas fa-star"></i> تفاصيل الدرجات</h4>
                        <div class="detail-row"><span class="label">إجمالي الدرجات</span><span class="value">${this.stats.grades.total}</span></div>
                        <div class="detail-row"><span class="label">المعدل العام</span><span class="value" style="color:${this.stats.grades.average >= 70 ? 'var(--um-success)' : 'var(--um-danger)'};">${this.stats.grades.average.toFixed(2)}</span></div>
                        <div class="detail-row"><span class="label">ممتاز</span><span class="value" style="color:var(--um-success);">${this.stats.grades.byResult['ممتاز'] || 0}</span></div>
                        <div class="detail-row"><span class="label">جيد جداً</span><span class="value" style="color:var(--um-info);">${this.stats.grades.byResult['جيد جداً'] || 0}</span></div>
                        <div class="detail-row"><span class="label">جيد</span><span class="value" style="color:#8B5CF6;">${this.stats.grades.byResult['جيد'] || 0}</span></div>
                        <div class="detail-row"><span class="label">مقبول</span><span class="value" style="color:var(--um-warning);">${this.stats.grades.byResult['مقبول'] || 0}</span></div>
                        <div class="detail-row"><span class="label">راسب</span><span class="value" style="color:var(--um-danger);">${this.stats.grades.byResult['راسب'] || 0}</span></div>
                    </div>
                    <div class="detail-card">
                        <h4><i class="fas fa-calendar-check"></i> المواظبة والتخرج</h4>
                        <div class="detail-row"><span class="label">نسبة الحضور</span><span class="value" style="color:var(--um-success);">${this.stats.attendance.averagePresent.toFixed(1)}%</span></div>
                        <div class="detail-row"><span class="label">نسبة الغياب</span><span class="value" style="color:var(--um-danger);">${this.stats.attendance.averageAbsent.toFixed(1)}%</span></div>
                        <div class="detail-row"><span class="label">إجمالي المتخرجين</span><span class="value">${this.stats.graduation.total}</span></div>
                        <div class="detail-row"><span class="label">ممتاز</span><span class="value" style="color:var(--um-success);">${this.stats.graduation.byRating['ممتاز'] || 0}</span></div>
                        <div class="detail-row"><span class="label">جيد جداً</span><span class="value" style="color:var(--um-info);">${this.stats.graduation.byRating['جيد جداً'] || 0}</span></div>
                        <div class="detail-row"><span class="label">جيد</span><span class="value" style="color:#8B5CF6;">${this.stats.graduation.byRating['جيد'] || 0}</span></div>
                        <div class="detail-row"><span class="label">مقبول</span><span class="value" style="color:var(--um-warning);">${this.stats.graduation.byRating['مقبول'] || 0}</span></div>
                    </div>
                </div>
            </div>
        `;
    }

    // ============================================================
    // 13. ربط الأحداث
    // ============================================================
    attachEvents() {
        document.getElementById('refreshStatsBtn')?.addEventListener('click', async () => {
            if (typeof showToast === 'function') {
                showToast('🔄 جاري تحديث البيانات...', 'info');
            }
            await this.loadAllData();
            this.renderAllCharts();
            if (typeof showToast === 'function') {
                showToast('✅ تم تحديث الإحصائيات بنجاح', 'success');
            }
        });
        document.getElementById('backToAdminBtn')?.addEventListener('click', () => this.goBack());
    }

    // ============================================================
    // 14. رسم جميع الرسوم البيانية باستخدام SVG
    // ============================================================
    renderAllCharts() {
        this.renderPieChart('chartSpecialization', this.stats.students.bySpecialization, 'التخصصات');
        this.renderBarChart('chartLevel', this.stats.students.byLevel, 'المستويات');
        this.renderPieChart('chartFeesStatus', {
            'مدفوعة بالكامل': this.stats.fees.byStatus.paid || 0,
            'مدفوعة جزئياً': this.stats.fees.byStatus.partial || 0,
            'غير مدفوعة': this.stats.fees.byStatus.unpaid || 0
        }, 'حالة الرسوم');
        this.renderBarChart('chartGrades', this.stats.grades.byResult, 'التقديرات');
        this.renderAttendanceChart('chartAttendance');
        this.renderPieChart('chartGender', this.stats.students.byGender, 'الجنس');
        this.renderPieChart('chartLibrary', this.stats.library.byType, 'نوع الكتاب');
        this.renderBarChart('chartStudentStatus', this.stats.students.byStatus, 'حالة الطلاب');
    }

    // ============================================================
    // 15. رسم Pie Chart باستخدام SVG - بألوان فاتحة
    // ============================================================
    renderPieChart(containerId, data, title) {
        const container = document.getElementById(containerId);
        if (!container) return;

        const entries = Object.entries(data).filter(([k, v]) => v > 0);
        if (entries.length === 0) {
            container.innerHTML = `<div class="chart-empty"><i class="fas fa-inbox"></i> لا توجد بيانات</div>`;
            return;
        }

        const total = entries.reduce((sum, [k, v]) => sum + v, 0);
        const size = 180;
        const center = size / 2;
        const radius = 80;
        let startAngle = 0;
        let svg = `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">`;

        // رسم القطع
        entries.forEach(([label, value], index) => {
            const percentage = value / total;
            const angle = percentage * 2 * Math.PI;
            const endAngle = startAngle + angle;

            const x1 = center + radius * Math.cos(startAngle);
            const y1 = center + radius * Math.sin(startAngle);
            const x2 = center + radius * Math.cos(endAngle);
            const y2 = center + radius * Math.sin(endAngle);

            const largeArc = angle > Math.PI ? 1 : 0;
            const color = this.colors[index % this.colors.length];

            svg += `<path d="M ${center} ${center} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} Z" fill="${color}" stroke="white" stroke-width="2"/>`;
            startAngle = endAngle;
        });

        // دائرة داخلية
        svg += `<circle cx="${center}" cy="${center}" r="30" fill="white" opacity="0.8"/>`;
        svg += `<text x="${center}" y="${center + 5}" text-anchor="middle" font-size="14" font-weight="bold" fill="var(--um-gray-700)">${total}</text>`;
        svg += `</svg>`;

        // إضافة وسيلة الإيضاح
        let legend = `<div class="chart-legend">`;
        entries.forEach(([label, value], index) => {
            const color = this.colors[index % this.colors.length];
            const displayLabel = label.length > 12 ? label.substring(0, 10) + '...' : label;
            legend += `<div class="legend-item"><span class="color-box" style="background:${color}"></span> ${displayLabel}: ${value}</div>`;
        });
        legend += `</div>`;

        container.innerHTML = svg + legend;
    }

    // ============================================================
    // 16. رسم Bar Chart باستخدام SVG - بألوان فاتحة
    // ============================================================
    renderBarChart(containerId, data, title) {
        const container = document.getElementById(containerId);
        if (!container) return;

        const entries = Object.entries(data).filter(([k, v]) => v > 0);
        if (entries.length === 0) {
            container.innerHTML = `<div class="chart-empty"><i class="fas fa-inbox"></i> لا توجد بيانات</div>`;
            return;
        }

        const maxValue = Math.max(...entries.map(([k, v]) => v), 1);
        const barWidth = 30;
        const gap = 15;
        const totalWidth = entries.length * (barWidth + gap) + 40;
        const height = 200;
        const chartHeight = height - 40;

        let svg = `<svg width="${Math.max(totalWidth, 300)}" height="${height}" viewBox="0 0 ${Math.max(totalWidth, 300)} ${height}">`;

        // رسم الأعمدة
        entries.forEach(([label, value], index) => {
            const barHeight = (value / maxValue) * chartHeight;
            const x = 20 + index * (barWidth + gap);
            const y = height - 20 - barHeight;
            const color = this.colors[index % this.colors.length];

            svg += `<rect x="${x}" y="${y}" width="${barWidth}" height="${barHeight}" fill="${color}" rx="4" ry="4">`;
            svg += `<title>${label}: ${value}</title>`;
            svg += `</rect>`;

            // عرض القيمة أعلى العمود
            if (value > 0) {
                svg += `<text x="${x + barWidth / 2}" y="${y - 5}" text-anchor="middle" font-size="10" fill="var(--um-gray-600)" font-weight="bold">${value}</text>`;
            }

            // اسم العمود
            const labelText = label.length > 10 ? label.substring(0, 8) + '...' : label;
            svg += `<text x="${x + barWidth / 2}" y="${height - 5}" text-anchor="middle" font-size="9" fill="var(--um-gray-500)" transform="rotate(-45, ${x + barWidth / 2}, ${height - 5})">${labelText}</text>`;
        });

        // خطوط المساعدة الأفقية
        for (let i = 1; i <= 4; i++) {
            const y = height - 20 - (i * chartHeight / 4);
            const val = Math.round((i * maxValue / 4));
            svg += `<line x1="10" y1="${y}" x2="${totalWidth - 10}" y2="${y}" stroke="var(--um-border)" stroke-width="0.5" stroke-dasharray="4,4"/>`;
            svg += `<text x="5" y="${y + 3}" font-size="8" fill="var(--um-gray-400)">${val}</text>`;
        }

        svg += `</svg>`;

        // إضافة وسيلة الإيضاح
        let legend = `<div class="chart-legend">`;
        entries.forEach(([label, value], index) => {
            const color = this.colors[index % this.colors.length];
            const displayLabel = label.length > 12 ? label.substring(0, 10) + '...' : label;
            legend += `<div class="legend-item"><span class="color-box" style="background:${color}"></span> ${displayLabel}: ${value}</div>`;
        });
        legend += `</div>`;

        container.innerHTML = svg + legend;
    }

    // ============================================================
    // 17. رسم Attendance Chart (Doughnut-like باستخدام SVG) - بألوان فاتحة
    // ============================================================
    renderAttendanceChart(containerId) {
        const container = document.getElementById(containerId);
        if (!container) return;

        const present = this.stats.attendance.averagePresent || 0;
        const absent = this.stats.attendance.averageAbsent || 0;

        if (present === 0 && absent === 0) {
            container.innerHTML = `<div class="chart-empty"><i class="fas fa-inbox"></i> لا توجد بيانات</div>`;
            return;
        }

        const total = present + absent;
        const size = 180;
        const center = size / 2;
        const radius = 75;

        // حساب زوايا القطع
        const presentAngle = (present / 100) * 2 * Math.PI;
        const absentAngle = (absent / 100) * 2 * Math.PI;

        let svg = `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">`;

        // قطاع الحضور
        const x1 = center + radius * Math.cos(-Math.PI / 2);
        const y1 = center + radius * Math.sin(-Math.PI / 2);
        const x2 = center + radius * Math.cos(-Math.PI / 2 + presentAngle);
        const y2 = center + radius * Math.sin(-Math.PI / 2 + presentAngle);
        const largeArc1 = presentAngle > Math.PI ? 1 : 0;

        svg += `<path d="M ${center} ${center} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc1} 1 ${x2} ${y2} Z" fill="var(--um-success)" stroke="white" stroke-width="2"/>`;

        // قطاع الغياب
        if (absentAngle > 0) {
            const x3 = center + radius * Math.cos(-Math.PI / 2 + presentAngle);
            const y3 = center + radius * Math.sin(-Math.PI / 2 + presentAngle);
            const x4 = center + radius * Math.cos(-Math.PI / 2 + presentAngle + absentAngle);
            const y4 = center + radius * Math.sin(-Math.PI / 2 + presentAngle + absentAngle);
            const largeArc2 = absentAngle > Math.PI ? 1 : 0;

            svg += `<path d="M ${center} ${center} L ${x3} ${y3} A ${radius} ${radius} 0 ${largeArc2} 1 ${x4} ${y4} Z" fill="var(--um-danger)" stroke="white" stroke-width="2"/>`;
        }

        // دائرة داخلية
        svg += `<circle cx="${center}" cy="${center}" r="35" fill="white" opacity="0.9"/>`;
        svg += `<text x="${center}" y="${center - 5}" text-anchor="middle" font-size="14" font-weight="bold" fill="var(--um-gray-700)">${present.toFixed(1)}%</text>`;
        svg += `<text x="${center}" y="${center + 12}" text-anchor="middle" font-size="9" fill="var(--um-gray-500)">حضور</text>`;
        svg += `</svg>`;

        // وسيلة الإيضاح
        const legend = `
            <div class="chart-legend">
                <div class="legend-item"><span class="color-box" style="background:var(--um-success)"></span> حضور: ${present.toFixed(1)}%</div>
                <div class="legend-item"><span class="color-box" style="background:var(--um-danger)"></span> غياب: ${absent.toFixed(1)}%</div>
            </div>
        `;

        container.innerHTML = svg + legend;
    }

    // ============================================================
    // 18. الرجوع إلى الصفحة السابقة - بألوان فاتحة
    // ============================================================
    goBack() {
        const container = document.getElementById('dynamicContent');
        container.innerHTML = `
            <div class="admin-permissions-container" style="padding: 20px; background: var(--um-bg-page); border-radius: var(--um-radius-lg); border: 1px solid rgba(74,111,165,0.04);">
                <style>
                    .admin-permissions-container h2 {
                        font-size: 24px;
                        font-weight: 700;
                        color: var(--um-gray-700);
                        margin-bottom: 20px;
                    }
                    .admin-permissions-container h2 i {
                        color: var(--um-primary-gold);
                    }
                    .admin-cards-grid {
                        display: grid;
                        grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
                        gap: 20px;
                        margin-top: 20px;
                    }
                    .admin-action-card {
                        background: var(--um-bg-white);
                        border-radius: var(--um-radius-lg);
                        padding: 24px;
                        text-align: center;
                        cursor: pointer;
                        transition: var(--um-transition);
                        box-shadow: var(--um-shadow-sm);
                        border: 1px solid rgba(74,111,165,0.04);
                    }
                    .admin-action-card:hover {
                        transform: translateY(-4px);
                        box-shadow: var(--um-shadow-md);
                        border-color: var(--um-primary-gold);
                    }
                    .admin-action-card i {
                        font-size: 36px;
                        color: var(--um-primary-gold);
                        margin-bottom: 12px;
                    }
                    .admin-action-card h3 {
                        font-size: 16px;
                        color: var(--um-gray-700);
                        margin: 0 0 6px 0;
                    }
                    .admin-action-card p {
                        font-size: 13px;
                        color: var(--um-gray-500);
                        margin: 0;
                    }
                </style>
                <h2><i class="fas fa-user-shield"></i> الإدارة والصلاحيات</h2>
                <div class="admin-cards-grid">
                    <div class="admin-action-card" data-action="add-student"><i class="fas fa-user-plus"></i><h3>إضافة طالب</h3><p>إضافة طالب جديد</p></div>
                    <div class="admin-action-card" data-action="manage-subjects"><i class="fas fa-book"></i><h3>إدارة المواد</h3><p>إضافة وتعديل المواد</p></div>
                    <div class="admin-action-card" data-action="manage-fees"><i class="fas fa-coins"></i><h3>إدارة الرسوم</h3><p>تحديد الرسوم الدراسية</p></div>
                    <div class="admin-action-card" data-action="user-management"><i class="fas fa-users-cog"></i><h3>إدارة المستخدمين</h3><p>إدارة حسابات المستخدمين</p></div>
                    <div class="admin-action-card" data-action="library"><i class="fas fa-book"></i><h3>المكتبة الرقمية</h3><p>إدارة كتب المكتبة</p></div>
                    <div class="admin-action-card" data-action="dashboard-stats"><i class="fas fa-chart-pie"></i><h3>الإحصائيات</h3><p>عرض الإحصائيات والرسوم البيانية</p></div>
                </div>
            </div>
        `;
        container.querySelectorAll('.admin-action-card').forEach(card => {
            card.addEventListener('click', async () => {
                const action = card.getAttribute('data-action');
                if (action === 'add-student' && typeof AddStudent !== 'undefined') {
                    new AddStudent().show();
                } else if (action === 'manage-subjects' && typeof ManageSubjects !== 'undefined') {
                    new ManageSubjects().show();
                } else if (action === 'manage-fees' && typeof ManageFees !== 'undefined') {
                    new ManageFees().show();
                } else if (action === 'user-management' && typeof UserManagement !== 'undefined') {
                    new UserManagement().show();
                } else if (action === 'library' && typeof Library !== 'undefined') {
                    new Library().show();
                } else if (action === 'dashboard-stats' && typeof DashboardStatistics !== 'undefined') {
                    new DashboardStatistics().show();
                } else {
                    showToast('⚠️ هذه الميزة غير متاحة حالياً', 'warning');
                }
            });
        });
        showToast('📋 تم العودة إلى لوحة الإدارة', 'info');
    }
}

// ============================================================
// تصدير الكلاس
// ============================================================
if (typeof module !== 'undefined' && module.exports) {
    module.exports = DashboardStatistics;
}
if (typeof window !== 'undefined') {
    window.DashboardStatistics = DashboardStatistics;
    console.log('✅ DashboardStatistics class loaded successfully');
}