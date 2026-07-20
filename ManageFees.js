/**
 * ============================================================
 * ManageFees - كلاس إدارة الرسوم الدراسية (نسخة مبسطة)
 * ============================================================
 * عرض احترافي لرسوم المستويات مع الأعمدة المطلوبة فقط:
 * - المستوى
 * - التخصص
 * - الرسوم الدراسية
 * - الحمل المسموح
 * تم حذف أزرار التعديل والتصدير
 * ============================================================
 */

class ManageFees {
    constructor() {
        this.api = null;
        this.auth = null;
        this.feesDue = [];
        this.feesPaid = [];
        this.exemptions = [];
        this.students = [];
        this.academicPaths = [];
        this.specializations = [];
        this.levels = [];
        this.filteredFees = [];
        this.selectedFees = new Set();
        this.searchTerm = '';
        this.statusFilter = 'all';
        this.isSubmitting = false;
        this.container = document.getElementById('dynamicContent');
        this.archive = this.loadArchive();
        this.isInitialized = false;
        this.activeTab = 'general';
        this.levelFees = [];
        this.filteredLevelFees = [];

        this.chartData = null;
        this.selectedLevelId = null;

        // 🌸 ألوان فاتحة وناعمة
        this.colors = {
            gold: '#E8C84A',
            goldLight: '#F5E6A3',
            darkBlue: '#4A6FA5',
            lightBlue: '#6B8FC4',
            success: '#2D7D5A',
            successLight: '#E3F5EC',
            danger: '#B33A3A',
            dangerLight: '#FDE8E8',
            warning: '#8A6D2B',
            warningLight: '#FEF6E0',
            gray: '#64748B',
            grayLight: '#F0F4F8',
            white: '#FFFFFF',
            info: '#4A6FA5',
            infoLight: '#E8EEF5',
            levelColors: ['#4A6FA5', '#6B8FC4', '#8AACD4', '#A8C8E8', '#4AFA5A', '#F0DBA8']
        };
    }

    // ============================================================
    // 1. تهيئة الكلاسات من النطاق العام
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
    // 2. إدارة سجل الأرشفة
    // ============================================================
    loadArchive() {
        const saved = localStorage.getItem('fees_archive');
        return saved ? JSON.parse(saved) : [];
    }

    saveToArchive(name, action, details = '') {
        try {
            const currentUser = this.auth ? this.auth.getCurrentUser() : null;
            this.archive.unshift({
                id: Date.now(),
                name: name,
                date: new Date().toLocaleString('ar-EG'),
                action: action,
                details: details,
                performedBy: currentUser?.FullName || currentUser?.Username || 'المدير',
                timestamp: Date.now()
            });
            if (this.archive.length > 100) this.archive.length = 100;
            localStorage.setItem('fees_archive', JSON.stringify(this.archive));
        } catch (e) {
            console.warn('فشل حفظ سجل الأرشفة:', e);
        }
    }

    // ============================================================
    // 3. تحميل البيانات من قاعدة البيانات
    // ============================================================
    async loadData() {
        try {
            if (!this.api) {
                if (!this.initClasses()) return false;
            }

            const specializations = await this.api.get('/specializations');
            this.specializations = Array.isArray(specializations) ? specializations : [];

            const levels = await this.api.get('/levels');
            this.levels = Array.isArray(levels) ? levels : [];

            const feesDue = await this.api.get('/fees/due');
            this.feesDue = Array.isArray(feesDue) ? feesDue.map(f => ({
                dueId: f.dueId || f.id,
                amount: f.amount || 0,
                description: f.description || '',
                walletNumber: f.walletNumber || '',
                pathId: f.pathId,
                studentName: f.studentName || f.academicPath?.student?.studentNameAr || '',
                academicNumber: f.academicNumber || f.academicPath?.academicNumber || '',
                levelName: f.levelName || f.academicPath?.level?.levelName || '',
                specializationName: f.specializationName || f.academicPath?.specialization?.specializationName || '',
                paidAmount: f.paidAmount || 0,
                remainingAmount: (f.amount || 0) - (f.paidAmount || 0),
                isPaid: (f.paidAmount || 0) >= (f.amount || 0),
                createdDate: f.createdDate || new Date().toISOString().split('T')[0]
            })) : [];

            const feesPaid = await this.api.get('/fees/paid');
            this.feesPaid = Array.isArray(feesPaid) ? feesPaid.map(f => ({
                paidId: f.paidId || f.id,
                installmentAmount: f.installmentAmount || 0,
                installmentDescription: f.installmentDescription || '',
                receiptNumber: f.receiptNumber || '',
                paymentDate: f.paymentDate || new Date().toISOString().split('T')[0],
                entryBy: f.entryBy || '',
                pathId: f.pathId,
                dueId: f.dueId,
                studentName: f.studentName || '',
                academicNumber: f.academicNumber || ''
            })) : [];

            const exemptions = await this.api.get('/fees/exemptions');
            this.exemptions = Array.isArray(exemptions) ? exemptions : [];

            const students = await this.api.get('/students');
            this.students = Array.isArray(students) ? students : [];

            const academicPaths = await this.api.get('/academicpaths');
            this.academicPaths = Array.isArray(academicPaths) ? academicPaths : [];

            this.levelFees = this.levels.map(level => ({
                levelId: level.levelId,
                levelName: level.levelName || 'مستوى',
                specializationId: level.specializationId,
                specializationName: this.specializations.find(s => s.specializationId === level.specializationId)?.specializationName || '—',
                levelFees: level.levelFees || 0,
                subjectsCount: level.subjectsCount || 0,
                failedSubjectsCount: level.failedSubjectsCount || 0,
                allowedCarryOver: level.allowedCarryOver || 0,
                color: this.getLevelColor(level.levelName || ''),
                icon: this.getLevelIcon(level.levelName || '')
            }));

            this.filteredFees = [...this.feesDue];
            this.filteredLevelFees = [...this.levelFees];
            this.applyFilters();
            return true;
        } catch (error) {
            console.error('خطأ في تحميل البيانات:', error);
            if (typeof showErrorMessage === 'function') {
                showErrorMessage('❌ فشل تحميل البيانات: ' + error.message);
            }
            return false;
        }
    }

    // ============================================================
    // 4. دوال مساعدة للتصميم المميز - بألوان فاتحة
    // ============================================================
    getLevelColor(levelName) {
        const colors = {
            'الأول': '#4A6FA5',
            'الثاني': '#6B8FC4',
            'الثالث': '#8AACD4',
            'الرابع': '#A8C8E8',
            'الخامس': '#E8C84A',
            'السادس': '#F5E6A3'
        };
        for (const [key, color] of Object.entries(colors)) {
            if (levelName.includes(key)) return color;
        }
        return '#4A6FA5';
    }

    getLevelIcon(levelName) {
        const icons = {
            'الأول': 'fa-arrow-up',
            'الثاني': 'fa-arrow-up',
            'الثالث': 'fa-arrow-up',
            'الرابع': 'fa-arrow-up',
            'الخامس': 'fa-arrow-up',
            'السادس': 'fa-arrow-up'
        };
        for (const [key, icon] of Object.entries(icons)) {
            if (levelName.includes(key)) return icon;
        }
        return 'fa-graduation-cap';
    }

    // ============================================================
    // 5. تطبيق الفلاتر والبحث
    // ============================================================
    applyFilters() {
        let filtered = [...this.feesDue];

        if (this.statusFilter === 'paid') {
            filtered = filtered.filter(f => f.isPaid);
        } else if (this.statusFilter === 'unpaid') {
            filtered = filtered.filter(f => !f.isPaid);
        } else if (this.statusFilter === 'partial') {
            filtered = filtered.filter(f => !f.isPaid && f.paidAmount > 0);
        }

        if (this.searchTerm) {
            const term = this.searchTerm.toLowerCase();
            filtered = filtered.filter(f =>
                f.studentName?.toLowerCase().includes(term) ||
                f.academicNumber?.toLowerCase().includes(term) ||
                f.description?.toLowerCase().includes(term)
            );
        }

        this.filteredFees = filtered;
    }

    // ============================================================
    // 6. عرض صفحة رسوم المستويات - بألوان فاتحة
    // ============================================================
    async show() {
        try {
            if (!this.api && !this.initClasses()) {
                this.container.innerHTML = `
                    <div style="text-align: center; padding: 60px 20px; background: var(--um-bg-white); border-radius: var(--um-radius-lg); border: 1px solid rgba(74,111,165,0.04);">
                        <i class="fas fa-exclamation-triangle" style="font-size: 48px; color: var(--um-danger);"></i>
                        <h3 style="color: var(--um-gray-700); margin-top: 16px;">خطأ في التهيئة</h3>
                        <p style="color: var(--um-gray-500);">فشل تحميل النظام، يرجى تحديث الصفحة</p>
                    </div>
                `;
                return;
            }

            await this.loadData();
            const html = this.renderEnhancedPage();
            this.container.innerHTML = html;
            this.attachEnhancedEvents();
            this.animateCards();

            if (typeof showToast === 'function') {
                showToast('💰 تم تحميل إدارة الرسوم بنجاح', 'info');
            }
        } catch (error) {
            console.error('خطأ في عرض إدارة الرسوم:', error);
            this.container.innerHTML = `
                <div style="text-align: center; padding: 60px 20px; background: var(--um-bg-white); border-radius: var(--um-radius-lg); border: 1px solid rgba(74,111,165,0.04);">
                    <i class="fas fa-exclamation-triangle" style="font-size: 48px; color: var(--um-danger);"></i>
                    <h3 style="color: var(--um-gray-700); margin-top: 16px;">حدث خطأ</h3>
                    <p style="color: var(--um-gray-500);">فشل تحميل إدارة الرسوم: ${error.message}</p>
                </div>
            `;
        }
    }

    // ============================================================
    // 7. عرض الصفحة المحسنة مع الأعمدة المطلوبة فقط - بألوان فاتحة
    // ============================================================
    renderEnhancedPage() {
        this.applyFilters();

        const totalLevels = this.filteredLevelFees.length;
        const avgFee = totalLevels > 0
            ? this.filteredLevelFees.reduce((sum, l) => sum + l.levelFees, 0) / totalLevels
            : 0;
        const maxFee = totalLevels > 0
            ? Math.max(...this.filteredLevelFees.map(l => l.levelFees))
            : 0;
        const minFee = totalLevels > 0
            ? Math.min(...this.filteredLevelFees.map(l => l.levelFees))
            : 0;

        return `
            <div class="manage-fees-enhanced" style="padding: 24px; background: var(--um-bg-page); border-radius: var(--um-radius-2xl); min-height: calc(100vh - 120px); border: 1px solid rgba(74,111,165,0.04);">
                <style>
                    /* ====== التصميم الرئيسي ====== */
                    .manage-fees-enhanced .enhanced-header {
                        display: flex;
                        justify-content: space-between;
                        align-items: center;
                        margin-bottom: 32px;
                        flex-wrap: wrap;
                        gap: 16px;
                    }

                    .manage-fees-enhanced .enhanced-header .header-title {
                        display: flex;
                        align-items: center;
                        gap: 12px;
                    }

                    .manage-fees-enhanced .enhanced-header .header-title h1 {
                        font-size: 28px;
                        font-weight: 800;
                        color: var(--um-gray-700);
                        margin: 0;
                        letter-spacing: -0.5px;
                    }

                    .manage-fees-enhanced .enhanced-header .header-title h1 i {
                        color: var(--um-primary-gold);
                        margin-left: 12px;
                    }

                    .manage-fees-enhanced .enhanced-header .header-title .badge-premium {
                        background: linear-gradient(135deg, var(--um-primary-gold), var(--um-gold-soft));
                        color: var(--um-gray-700);
                        padding: 4px 16px;
                        border-radius: var(--um-radius-full);
                        font-size: 12px;
                        font-weight: 700;
                        box-shadow: 0 2px 8px rgba(232, 200, 74, 0.2);
                    }

                    .manage-fees-enhanced .header-actions {
                        display: flex;
                        gap: 12px;
                        align-items: center;
                    }

                    .manage-fees-enhanced .btn-premium {
                        background: linear-gradient(135deg, var(--um-primary-light), var(--um-primary-soft));
                        color: white;
                        border: none;
                        padding: 10px 24px;
                        border-radius: var(--um-radius);
                        font-weight: 600;
                        font-size: 14px;
                        cursor: pointer;
                        display: flex;
                        align-items: center;
                        gap: 8px;
                        transition: var(--um-transition);
                        box-shadow: var(--um-shadow);
                    }

                    .manage-fees-enhanced .btn-premium:hover {
                        transform: translateY(-2px);
                        box-shadow: var(--um-shadow-md);
                        background: var(--um-primary-gold);
                        color: var(--um-gray-700);
                    }

                    .manage-fees-enhanced .btn-premium-outline {
                        background: transparent;
                        color: var(--um-gray-700);
                        border: 2px solid var(--um-border);
                        padding: 8px 20px;
                        border-radius: var(--um-radius);
                        font-weight: 600;
                        font-size: 14px;
                        cursor: pointer;
                        display: flex;
                        align-items: center;
                        gap: 8px;
                        transition: var(--um-transition);
                    }

                    .manage-fees-enhanced .btn-premium-outline:hover {
                        border-color: var(--um-primary-gold);
                        background: var(--um-gold-light);
                        transform: translateY(-2px);
                    }

                    /* ====== بطاقات الإحصائيات ====== */
                    .manage-fees-enhanced .stats-grid-premium {
                        display: grid;
                        grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
                        gap: 20px;
                        margin-bottom: 32px;
                    }

                    .manage-fees-enhanced .stat-card-premium {
                        background: var(--um-bg-white);
                        border-radius: var(--um-radius-lg);
                        padding: 20px 24px;
                        box-shadow: var(--um-shadow-sm);
                        border: 1px solid rgba(74,111,165,0.04);
                        transition: var(--um-transition);
                        position: relative;
                        overflow: hidden;
                    }

                    .manage-fees-enhanced .stat-card-premium::before {
                        content: '';
                        position: absolute;
                        top: 0;
                        left: 0;
                        right: 0;
                        height: 4px;
                        background: linear-gradient(90deg, var(--um-primary-gold), var(--um-gold-soft));
                        opacity: 0;
                        transition: opacity 0.3s ease;
                    }

                    .manage-fees-enhanced .stat-card-premium:hover {
                        transform: translateY(-4px);
                        box-shadow: var(--um-shadow);
                    }

                    .manage-fees-enhanced .stat-card-premium:hover::before {
                        opacity: 1;
                    }

                    .manage-fees-enhanced .stat-card-premium .stat-icon {
                        font-size: 24px;
                        width: 48px;
                        height: 48px;
                        border-radius: var(--um-radius);
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        margin-bottom: 12px;
                    }

                    .manage-fees-enhanced .stat-card-premium .stat-number {
                        font-size: 28px;
                        font-weight: 800;
                        color: var(--um-gray-700);
                        line-height: 1.2;
                    }

                    .manage-fees-enhanced .stat-card-premium .stat-label {
                        font-size: 13px;
                        color: var(--um-gray-400);
                        margin-top: 4px;
                    }

                    .manage-fees-enhanced .stat-card-premium .stat-sub {
                        font-size: 12px;
                        color: var(--um-gray-500);
                        margin-top: 8px;
                        padding-top: 8px;
                        border-top: 1px solid var(--um-border);
                    }

                    /* ====== أدوات البحث والفلترة ====== */
                    .manage-fees-enhanced .tools-bar-premium {
                        display: flex;
                        flex-wrap: wrap;
                        gap: 16px;
                        margin-bottom: 24px;
                        background: var(--um-bg-white);
                        padding: 16px 20px;
                        border-radius: var(--um-radius-lg);
                        border: 1px solid rgba(74,111,165,0.04);
                        align-items: center;
                    }

                    .manage-fees-enhanced .tools-bar-premium .search-wrapper {
                        flex: 1;
                        min-width: 200px;
                        position: relative;
                    }

                    .manage-fees-enhanced .tools-bar-premium .search-wrapper input {
                        width: 100%;
                        padding: 10px 16px 10px 44px;
                        border: 2px solid var(--um-border);
                        border-radius: var(--um-radius);
                        font-size: 14px;
                        transition: var(--um-transition);
                        background: var(--um-bg-soft);
                        color: var(--um-gray-700);
                    }

                    .manage-fees-enhanced .tools-bar-premium .search-wrapper input:focus {
                        outline: none;
                        border-color: var(--um-primary-gold);
                        box-shadow: 0 0 0 3px rgba(232, 200, 74, 0.08);
                        background: var(--um-bg-white);
                    }

                    .manage-fees-enhanced .tools-bar-premium .search-wrapper input::placeholder {
                        color: var(--um-gray-400);
                    }

                    .manage-fees-enhanced .tools-bar-premium .search-wrapper i {
                        position: absolute;
                        right: 16px;
                        top: 50%;
                        transform: translateY(-50%);
                        color: var(--um-gray-400);
                    }

                    .manage-fees-enhanced .tools-bar-premium .filter-select {
                        padding: 10px 16px;
                        border: 2px solid var(--um-border);
                        border-radius: var(--um-radius);
                        font-size: 14px;
                        background: var(--um-bg-soft);
                        color: var(--um-gray-700);
                        transition: var(--um-transition);
                        min-width: 140px;
                        cursor: pointer;
                    }

                    .manage-fees-enhanced .tools-bar-premium .filter-select:focus {
                        outline: none;
                        border-color: var(--um-primary-gold);
                        box-shadow: 0 0 0 3px rgba(232, 200, 74, 0.08);
                    }

                    /* ====== جدول المستويات (4 أعمدة فقط) ====== */
                    .manage-fees-enhanced .levels-table-premium {
                        background: var(--um-bg-white);
                        border-radius: var(--um-radius-lg);
                        overflow: hidden;
                        border: 1px solid rgba(74,111,165,0.04);
                        box-shadow: var(--um-shadow-sm);
                    }

                    .manage-fees-enhanced .levels-table-premium table {
                        width: 100%;
                        border-collapse: collapse;
                    }

                    .manage-fees-enhanced .levels-table-premium thead {
                        background: linear-gradient(135deg, var(--um-primary-light), var(--um-primary-soft));
                    }

                    .manage-fees-enhanced .levels-table-premium th {
                        padding: 16px 20px;
                        text-align: right;
                        color: white;
                        font-weight: 600;
                        font-size: 13px;
                        letter-spacing: 0.5px;
                        border-left: 1px solid rgba(255,255,255,0.08);
                    }

                    .manage-fees-enhanced .levels-table-premium th:last-child {
                        border-left: none;
                    }

                    .manage-fees-enhanced .levels-table-premium td {
                        padding: 14px 20px;
                        border-bottom: 1px solid var(--um-border);
                        vertical-align: middle;
                        color: var(--um-gray-600);
                    }

                    .manage-fees-enhanced .levels-table-premium tbody tr {
                        transition: var(--um-transition);
                    }

                    .manage-fees-enhanced .levels-table-premium tbody tr:hover {
                        background: var(--um-gray-50);
                        cursor: pointer;
                    }

                    .manage-fees-enhanced .levels-table-premium .level-badge {
                        display: flex;
                        align-items: center;
                        gap: 10px;
                    }

                    .manage-fees-enhanced .levels-table-premium .level-badge .level-color {
                        width: 12px;
                        height: 12px;
                        border-radius: 50%;
                        display: inline-block;
                        flex-shrink: 0;
                    }

                    .manage-fees-enhanced .levels-table-premium .level-badge .level-name {
                        font-weight: 600;
                        color: var(--um-gray-700);
                    }

                    .manage-fees-enhanced .levels-table-premium .level-badge .level-icon {
                        font-size: 16px;
                        color: var(--um-primary-gold);
                    }

                    .manage-fees-enhanced .fee-amount-premium {
                        font-weight: 700;
                        color: var(--um-gray-700);
                        font-size: 16px;
                    }

                    .manage-fees-enhanced .fee-amount-premium .currency {
                        font-size: 12px;
                        color: var(--um-gray-400);
                        font-weight: 400;
                    }

                    .manage-fees-enhanced .specialization-tag {
                        background: var(--um-info-light);
                        color: var(--um-info);
                        padding: 4px 14px;
                        border-radius: var(--um-radius-full);
                        font-size: 12px;
                        font-weight: 500;
                        display: inline-block;
                    }

                    .manage-fees-enhanced .carry-over-badge {
                        background: var(--um-success-light);
                        color: var(--um-success);
                        padding: 4px 14px;
                        border-radius: var(--um-radius-full);
                        font-size: 12px;
                        font-weight: 500;
                        display: inline-block;
                    }

                    /* ====== تذييل الصفحة ====== */
                    .manage-fees-enhanced .footer-premium {
                        margin-top: 24px;
                        padding: 16px 20px;
                        background: var(--um-bg-white);
                        border-radius: var(--um-radius-lg);
                        border: 1px solid rgba(74,111,165,0.04);
                        display: flex;
                        justify-content: space-between;
                        align-items: center;
                        flex-wrap: wrap;
                        gap: 12px;
                    }

                    .manage-fees-enhanced .footer-premium .footer-info {
                        color: var(--um-gray-400);
                        font-size: 14px;
                    }

                    .manage-fees-enhanced .footer-premium .footer-info i {
                        margin-left: 6px;
                        color: var(--um-primary-gold);
                    }

                    .manage-fees-enhanced .btn-small-premium {
                        padding: 6px 14px;
                        border-radius: var(--um-radius-sm);
                        border: 1px solid var(--um-border);
                        background: var(--um-bg-white);
                        color: var(--um-gray-600);
                        font-size: 12px;
                        cursor: pointer;
                        transition: var(--um-transition);
                    }

                    .manage-fees-enhanced .btn-small-premium:hover {
                        border-color: var(--um-primary-gold);
                        color: var(--um-gray-700);
                        background: var(--um-gold-light);
                    }

                    /* ====== حالة عدم وجود بيانات ====== */
                    .manage-fees-enhanced .empty-state-premium {
                        text-align: center;
                        padding: 60px 20px;
                        background: var(--um-bg-white);
                        border-radius: var(--um-radius-lg);
                        border: 2px dashed var(--um-border);
                    }

                    .manage-fees-enhanced .empty-state-premium i {
                        font-size: 56px;
                        color: var(--um-gray-300);
                        margin-bottom: 16px;
                    }

                    .manage-fees-enhanced .empty-state-premium h3 {
                        color: var(--um-gray-700);
                        margin-bottom: 8px;
                    }

                    .manage-fees-enhanced .empty-state-premium p {
                        color: var(--um-gray-400);
                    }

                    /* ====== متجاوب ====== */
                    @media (max-width: 768px) {
                        .manage-fees-enhanced {
                            padding: 16px;
                        }
                        .manage-fees-enhanced .enhanced-header .header-title h1 {
                            font-size: 22px;
                        }
                        .manage-fees-enhanced .stats-grid-premium {
                            grid-template-columns: repeat(2, 1fr);
                        }
                        .manage-fees-enhanced .tools-bar-premium {
                            flex-direction: column;
                        }
                        .manage-fees-enhanced .tools-bar-premium .search-wrapper {
                            width: 100%;
                        }
                        .manage-fees-enhanced .levels-table-premium {
                            overflow-x: auto;
                        }
                        .manage-fees-enhanced .levels-table-premium table {
                            font-size: 13px;
                        }
                        .manage-fees-enhanced .levels-table-premium th,
                        .manage-fees-enhanced .levels-table-premium td {
                            padding: 10px 12px;
                        }
                    }

                    @media (max-width: 480px) {
                        .manage-fees-enhanced .stats-grid-premium {
                            grid-template-columns: 1fr;
                        }
                        .manage-fees-enhanced .enhanced-header {
                            flex-direction: column;
                            align-items: flex-start;
                        }
                        .manage-fees-enhanced .header-actions {
                            width: 100%;
                            flex-wrap: wrap;
                        }
                        .manage-fees-enhanced .header-actions .btn-premium,
                        .manage-fees-enhanced .header-actions .btn-premium-outline {
                            flex: 1;
                            justify-content: center;
                        }
                    }

                    /* ====== تأثيرات إضافية ====== */
                    .manage-fees-enhanced .slide-up {
                        animation: slideUp 0.6s ease forwards;
                    }

                    @keyframes slideUp {
                        from { opacity: 0; transform: translateY(40px); }
                        to { opacity: 1; transform: translateY(0); }
                    }

                    .manage-fees-enhanced .stat-card-premium,
                    .manage-fees-enhanced .slide-up {
                        opacity: 0;
                    }
                </style>

                <!-- الهيدر -->
                <div class="enhanced-header slide-up" style="opacity: 0; animation: slideUp 0.6s ease 0s forwards;">
                    <div class="header-title">
                        <h1>
                            <i class="fas fa-layer-group"></i>
                            رسوم المستويات
                            <span class="badge-premium">PRO</span>
                        </h1>
                    </div>
                    <div class="header-actions">
                        <button class="btn-premium-outline" id="backToAdminBtn">
                            <i class="fas fa-arrow-right"></i> رجوع
                        </button>
                        <button class="btn-premium" id="refreshLevelsBtn">
                            <i class="fas fa-sync-alt"></i> تحديث
                        </button>
                    </div>
                </div>

                <!-- بطاقات الإحصائيات -->
                <div class="stats-grid-premium slide-up" style="opacity: 0; animation: slideUp 0.6s ease 0.1s forwards;">
                    <div class="stat-card-premium">
                        <div class="stat-icon" style="background: var(--um-info-light); color: var(--um-info);">
                            <i class="fas fa-layer-group"></i>
                        </div>
                        <div class="stat-number">${totalLevels}</div>
                        <div class="stat-label">إجمالي المستويات</div>
                        <div class="stat-sub">مستوى دراسي</div>
                    </div>
                    <div class="stat-card-premium">
                        <div class="stat-icon" style="background: var(--um-success-light); color: var(--um-success);">
                            <i class="fas fa-coins"></i>
                        </div>
                        <div class="stat-number">${avgFee.toFixed(0)}</div>
                        <div class="stat-label">متوسط الرسوم</div>
                        <div class="stat-sub">ريال سعودي</div>
                    </div>
                    <div class="stat-card-premium">
                        <div class="stat-icon" style="background: var(--um-warning-light); color: var(--um-warning);">
                            <i class="fas fa-arrow-up"></i>
                        </div>
                        <div class="stat-number">${maxFee.toFixed(0)}</div>
                        <div class="stat-label">أعلى رسوم</div>
                        <div class="stat-sub">ريال سعودي</div>
                    </div>
                    <div class="stat-card-premium">
                        <div class="stat-icon" style="background: var(--um-danger-light); color: var(--um-danger);">
                            <i class="fas fa-arrow-down"></i>
                        </div>
                        <div class="stat-number">${minFee.toFixed(0)}</div>
                        <div class="stat-label">أقل رسوم</div>
                        <div class="stat-sub">ريال سعودي</div>
                    </div>
                </div>

                <!-- أدوات البحث والفلترة -->
                <div class="tools-bar-premium slide-up" style="opacity: 0; animation: slideUp 0.6s ease 0.2s forwards;">
                    <div class="search-wrapper">
                        <i class="fas fa-search"></i>
                        <input type="text" id="levelSearchInput" placeholder="ابحث عن مستوى أو تخصص...">
                    </div>
                    <select class="filter-select" id="specializationFilter">
                        <option value="all">جميع التخصصات</option>
                        ${this.specializations.map(s =>
            `<option value="${s.specializationId}">${this.escapeHtml(s.specializationName)}</option>`
        ).join('')}
                    </select>
                </div>

                <!-- جدول المستويات (4 أعمدة فقط) -->
                <div class="levels-table-premium slide-up" style="opacity: 0; animation: slideUp 0.6s ease 0.3s forwards;">
                    ${this.filteredLevelFees.length > 0 ? `
                        <table>
                            <thead>
                                <tr>
                                    <th style="width: 50px;">#</th>
                                    <th>المستوى</th>
                                    <th>التخصص</th>
                                    <th style="text-align: center;">الرسوم الدراسية</th>
                                    <th style="text-align: center;">الحمل المسموح</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${this.filteredLevelFees.map((level, index) => `
                                    <tr class="level-row" data-levelid="${level.levelId}">
                                        <td style="color: var(--um-gray-400); font-weight: 500;">${index + 1}</td>
                                        <td>
                                            <div class="level-badge">
                                                <span class="level-color" style="background: ${level.color};"></span>
                                                <span class="level-name">${this.escapeHtml(level.levelName)}</span>
                                                <i class="fas ${level.icon} level-icon"></i>
                                            </div>
                                        </td>
                                        <td>
                                            <span class="specialization-tag">${this.escapeHtml(level.specializationName)}</span>
                                        </td>
                                        <td style="text-align: center;">
                                            <span class="fee-amount-premium">
                                                ${level.levelFees.toFixed(2)} 
                                                <span class="currency">ريال</span>
                                            </span>
                                        </td>
                                        <td style="text-align: center;">
                                            <span class="carry-over-badge">${level.allowedCarryOver}</span>
                                        </td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    ` : `
                        <div class="empty-state-premium">
                            <i class="fas fa-layer-group"></i>
                            <h3>لا توجد مستويات</h3>
                            <p>لم يتم إضافة أي مستويات دراسية بعد</p>
                        </div>
                    `}
                </div>

                <!-- تذييل -->
                <div class="footer-premium slide-up" style="opacity: 0; animation: slideUp 0.6s ease 0.4s forwards;">
                    <div class="footer-info">
                        <i class="fas fa-info-circle"></i>
                        إجمالي ${this.filteredLevelFees.length} مستوى دراسي
                        ${this.filteredLevelFees.length !== this.levelFees.length ?
                ` (مصفى من ${this.levelFees.length})` : ''}
                    </div>
                </div>
            </div>
        `;
    }

    // ============================================================
    // 8. ربط الأحداث
    // ============================================================
    attachEnhancedEvents() {
        // زر العودة
        document.getElementById('backToAdminBtn')?.addEventListener('click', () => this.goBack());

        // زر تحديث
        document.getElementById('refreshLevelsBtn')?.addEventListener('click', async () => {
            await this.loadData();
            this.show();
            if (typeof showToast === 'function') {
                showToast('🔄 تم تحديث البيانات', 'info');
            }
        });

        // البحث في المستويات
        document.getElementById('levelSearchInput')?.addEventListener('input', (e) => {
            const term = e.target.value.toLowerCase().trim();
            this.filterLevels(term, document.getElementById('specializationFilter')?.value || 'all');
        });

        // فلتر التخصص
        document.getElementById('specializationFilter')?.addEventListener('change', (e) => {
            const searchTerm = document.getElementById('levelSearchInput')?.value || '';
            this.filterLevels(searchTerm, e.target.value);
        });

        // النقر على صف المستوى لعرض التفاصيل
        document.querySelectorAll('.level-row').forEach(row => {
            row.addEventListener('click', () => {
                const levelId = parseInt(row.dataset.levelid);
                this.showLevelDetails(levelId);
            });
        });
    }

    // ============================================================
    // 9. فلترة المستويات
    // ============================================================
    filterLevels(searchTerm, specializationId) {
        let filtered = [...this.levelFees];

        if (searchTerm) {
            filtered = filtered.filter(l =>
                l.levelName.toLowerCase().includes(searchTerm) ||
                l.specializationName.toLowerCase().includes(searchTerm)
            );
        }

        if (specializationId !== 'all') {
            filtered = filtered.filter(l =>
                l.specializationId == specializationId
            );
        }

        this.filteredLevelFees = filtered;
        this.updateLevelFeesTableEnhanced();
    }

    // ============================================================
    // 10. تحديث جدول المستويات
    // ============================================================
    updateLevelFeesTableEnhanced() {
        const table = document.querySelector('.levels-table-premium table tbody');
        if (!table) return;

        if (this.filteredLevelFees.length === 0) {
            table.innerHTML = `
                <tr>
                    <td colspan="5" style="text-align: center; padding: 40px; color: var(--um-gray-400);">
                        <i class="fas fa-layer-group" style="font-size: 36px; color: var(--um-gray-300); display: block; margin-bottom: 10px;"></i>
                        <p>لا توجد نتائج مطابقة</p>
                    </td>
                </tr>
            `;
            return;
        }

        table.innerHTML = this.filteredLevelFees.map((level, index) => `
            <tr class="level-row" data-levelid="${level.levelId}">
                <td style="color: var(--um-gray-400); font-weight: 500;">${index + 1}</td>
                <td>
                    <div class="level-badge">
                        <span class="level-color" style="background: ${level.color};"></span>
                        <span class="level-name">${this.escapeHtml(level.levelName)}</span>
                        <i class="fas ${level.icon} level-icon"></i>
                    </div>
                </td>
                <td>
                    <span class="specialization-tag">${this.escapeHtml(level.specializationName)}</span>
                </td>
                <td style="text-align: center;">
                    <span class="fee-amount-premium">
                        ${level.levelFees.toFixed(2)} 
                        <span class="currency">ريال</span>
                    </span>
                </td>
                <td style="text-align: center;">
                    <span class="carry-over-badge">${level.allowedCarryOver}</span>
                </td>
            </tr>
        `).join('');

        // إعادة ربط أحداث النقر
        document.querySelectorAll('.level-row').forEach(row => {
            row.addEventListener('click', () => {
                const levelId = parseInt(row.dataset.levelid);
                this.showLevelDetails(levelId);
            });
        });

        // تحديث الإحصائيات
        this.updateStatsEnhanced();
    }

    // ============================================================
    // 11. تحديث الإحصائيات
    // ============================================================
    updateStatsEnhanced() {
        const filtered = this.filteredLevelFees;
        const total = filtered.length;
        const avg = total > 0 ? filtered.reduce((sum, l) => sum + l.levelFees, 0) / total : 0;
        const max = total > 0 ? Math.max(...filtered.map(l => l.levelFees)) : 0;
        const min = total > 0 ? Math.min(...filtered.map(l => l.levelFees)) : 0;

        const statNumbers = document.querySelectorAll('.stat-number');
        if (statNumbers.length >= 4) {
            statNumbers[0].textContent = total;
            statNumbers[1].textContent = avg.toFixed(0);
            statNumbers[2].textContent = max.toFixed(0);
            statNumbers[3].textContent = min.toFixed(0);
        }

        const footerInfo = document.querySelector('.footer-info');
        if (footerInfo) {
            footerInfo.innerHTML = `
                <i class="fas fa-info-circle"></i>
                إجمالي ${total} مستوى دراسي
                ${total !== this.levelFees.length ? ` (مصفى من ${this.levelFees.length})` : ''}
            `;
        }
    }

    // ============================================================
    // 12. عرض تفاصيل المستوى - بألوان فاتحة
    // ============================================================
    showLevelDetails(levelId) {
        const level = this.levelFees.find(l => l.levelId === levelId);
        if (!level) {
            if (typeof showErrorMessage === 'function') {
                showErrorMessage('❌ المستوى غير موجود');
            }
            return;
        }

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-box" style="max-width: 480px; border-radius: var(--um-radius-xl); background: var(--um-bg-white); border: 1px solid rgba(74,111,165,0.04);">
                <div class="modal-header" style="background: linear-gradient(135deg, ${level.color}, ${level.color}dd); color: white; border-radius: var(--um-radius-xl) var(--um-radius-xl) 0 0; padding: 16px 20px; display: flex; justify-content: space-between; align-items: center; border-bottom: 3px solid var(--um-primary-gold);">
                    <h3 style="display: flex; align-items: center; gap: 12px; margin: 0; color: white;">
                        <i class="fas ${level.icon}"></i>
                        ${this.escapeHtml(level.levelName)}
                    </h3>
                    <button class="close-modal" style="background: rgba(255,255,255,0.15); border: none; color: white; border-radius: 50%; width: 32px; height: 32px; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: var(--um-transition);">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body" style="padding: 24px;">
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
                        <div style="background: var(--um-gray-50); padding: 16px; border-radius: var(--um-radius); text-align: center; border: 1px solid rgba(74,111,165,0.04);">
                            <div style="font-size: 24px; font-weight: 700; color: var(--um-gray-700);">${level.levelFees.toFixed(2)}</div>
                            <div style="font-size: 12px; color: var(--um-gray-400);">الرسوم الدراسية</div>
                        </div>
                        <div style="background: var(--um-gray-50); padding: 16px; border-radius: var(--um-radius); text-align: center; border: 1px solid rgba(74,111,165,0.04);">
                            <div style="font-size: 24px; font-weight: 700; color: var(--um-gray-700);">${level.subjectsCount}</div>
                            <div style="font-size: 12px; color: var(--um-gray-400);">عدد المواد</div>
                        </div>
                        <div style="background: var(--um-gray-50); padding: 16px; border-radius: var(--um-radius); text-align: center; border: 1px solid rgba(74,111,165,0.04);">
                            <div style="font-size: 24px; font-weight: 700; color: var(--um-danger);">${level.failedSubjectsCount}</div>
                            <div style="font-size: 12px; color: var(--um-gray-400);">مواد الرسوب</div>
                        </div>
                        <div style="background: var(--um-gray-50); padding: 16px; border-radius: var(--um-radius); text-align: center; border: 1px solid rgba(74,111,165,0.04);">
                            <div style="font-size: 24px; font-weight: 700; color: var(--um-success);">${level.allowedCarryOver}</div>
                            <div style="font-size: 12px; color: var(--um-gray-400);">الحمل المسموح</div>
                        </div>
                    </div>
                    <div style="margin-top: 16px; padding: 12px; background: var(--um-info-light); border-radius: var(--um-radius); text-align: center;">
                        <span style="color: var(--um-info); font-weight: 500;">
                            <i class="fas fa-tag"></i> ${this.escapeHtml(level.specializationName)}
                        </span>
                    </div>
                </div>
                <div class="modal-footer" style="display: flex; justify-content: center; padding: 16px 24px; border-top: 1px solid var(--um-border);">
                    <button class="btn btn-cancel" style="background: var(--um-gray-200); color: var(--um-gray-700); border: none; padding: 8px 24px; border-radius: var(--um-radius); cursor: pointer; transition: var(--um-transition);">
                        إغلاق
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        modal.querySelector('.close-modal').addEventListener('click', () => modal.remove());
        modal.querySelector('.btn-cancel').addEventListener('click', () => modal.remove());
        modal.addEventListener('click', (e) => { if (e.target === modal) modal.remove(); });
    }

    // ============================================================
    // 13. تأثيرات الحركة للبطاقات
    // ============================================================
    animateCards() {
        const cards = document.querySelectorAll('.stat-card-premium, .slide-up');
        cards.forEach((card, index) => {
            card.style.opacity = '0';
            card.style.animation = `slideUp 0.6s ease ${index * 0.1}s forwards`;
        });
    }

    // ============================================================
    // 14. دوال مساعدة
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

    // ============================================================
    // 15. الرجوع إلى الصفحة السابقة - بألوان فاتحة
    // ============================================================
    goBack() {
        const container = document.getElementById('dynamicContent');
        container.innerHTML = `
            <div class="admin-permissions-container" style="padding: 24px; background: var(--um-bg-page); border-radius: var(--um-radius-2xl); border: 1px solid rgba(74,111,165,0.04);">
                <style>
                    .admin-permissions-container h2 {
                        font-size: 24px;
                        font-weight: 700;
                        color: var(--um-gray-700);
                        margin-bottom: 24px;
                    }
                    .admin-permissions-container h2 i {
                        color: var(--um-primary-gold);
                    }
                    .admin-cards-grid {
                        display: grid;
                        grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
                        gap: 20px;
                    }
                    .admin-action-card {
                        background: var(--um-bg-white);
                        border-radius: var(--um-radius-lg);
                        padding: 24px;
                        text-align: center;
                        cursor: pointer;
                        transition: var(--um-transition);
                        border: 1px solid rgba(74,111,165,0.04);
                        box-shadow: var(--um-shadow-sm);
                    }
                    .admin-action-card:hover {
                        transform: translateY(-4px);
                        box-shadow: var(--um-shadow);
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
                    <div class="admin-action-card" data-action="add-student">
                        <i class="fas fa-user-plus"></i>
                        <h3>إضافة طالب</h3>
                        <p>إضافة طالب جديد إلى النظام</p>
                    </div>
                    <div class="admin-action-card" data-action="manage-subjects">
                        <i class="fas fa-book"></i>
                        <h3>إدارة المواد</h3>
                        <p>إضافة وتعديل المواد الدراسية</p>
                    </div>
                    <div class="admin-action-card" data-action="manage-fees">
                        <i class="fas fa-coins"></i>
                        <h3>إدارة الرسوم</h3>
                        <p>تحديد الرسوم الدراسية</p>
                    </div>
                    <div class="admin-action-card" data-action="user-management">
                        <i class="fas fa-users-cog"></i>
                        <h3>إدارة المستخدمين</h3>
                        <p>إدارة حسابات المستخدمين</p>
                    </div>
                </div>
            </div>
        `;

        container.querySelectorAll('.admin-action-card').forEach(card => {
            card.addEventListener('click', async () => {
                const action = card.getAttribute('data-action');
                if (action === 'add-student') {
                    if (typeof AddStudent !== 'undefined') {
                        const addStudent = new AddStudent();
                        await addStudent.show();
                    } else {
                        showToast('⚠️ إضافة الطالب غير متاحة حالياً', 'warning');
                    }
                } else if (action === 'manage-subjects') {
                    if (typeof ManageSubjects !== 'undefined') {
                        const manageSubjects = new ManageSubjects();
                        await manageSubjects.show();
                    } else {
                        showToast('⚠️ إدارة المواد غير متاحة حالياً', 'warning');
                    }
                } else if (action === 'manage-fees') {
                    if (typeof ManageFees !== 'undefined') {
                        const manageFees = new ManageFees();
                        await manageFees.show();
                    } else {
                        showToast('⚠️ إدارة الرسوم غير متاحة حالياً', 'warning');
                    }
                } else if (action === 'user-management') {
                    if (typeof UserManagement !== 'undefined') {
                        const userManagement = new UserManagement();
                        await userManagement.show();
                    } else {
                        showToast('⚠️ إدارة المستخدمين غير متاحة حالياً', 'warning');
                    }
                }
            });
        });

        if (typeof showToast === 'function') {
            showToast('📋 تم العودة إلى لوحة الإدارة', 'info');
        }
    }
}

// ============================================================
// تصدير الكلاس للاستخدام في النطاق العام
// ============================================================
if (typeof module !== 'undefined' && module.exports) {
    module.exports = ManageFees;
}

if (typeof window !== 'undefined') {
    window.ManageFees = ManageFees;
    console.log('✅ ManageFees (Enhanced) class loaded successfully');
}