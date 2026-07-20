/**
 * ============================================================
 * Library - كلاس إدارة المكتبة الرقمية (نسخة متكاملة مع تنسيق كامل)
 * ============================================================
 * هذا الكلاس يقوم بـ:
 * - عرض جميع الكتب في المكتبة
 * - إضافة كتاب جديد
 * - تعديل بيانات كتاب
 * - حذف كتاب
 * - البحث والتصفية حسب التخصص والمستوى والفصل
 * - عرض تفاصيل الكتاب
 * - إحصائيات المكتبة
 * - أرشفة العمليات
 * ============================================================
 */

class Library {
    constructor() {
        this.api = null;
        this.auth = null;
        this.books = [];
        this.filteredBooks = [];
        this.specializations = [];
        this.levels = [];
        this.selectedBooks = new Set();
        this.searchTerm = '';
        this.specializationFilter = 'all';
        this.levelFilter = 'all';
        this.semesterFilter = 'all';
        this.isSubmitting = false;
        this.container = document.getElementById('dynamicContent');
        this.archive = this.loadArchive();
        this.isInitialized = false;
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
        const saved = localStorage.getItem('library_archive');
        return saved ? JSON.parse(saved) : [];
    }

    saveToArchive(bookName, action, details = '') {
        try {
            const currentUser = this.auth ? this.auth.getCurrentUser() : null;
            this.archive.unshift({
                id: Date.now(),
                bookName: bookName,
                date: new Date().toLocaleString('ar-EG'),
                action: action,
                details: details,
                performedBy: currentUser?.FullName || currentUser?.Username || 'المدير',
                timestamp: Date.now()
            });
            if (this.archive.length > 100) this.archive.length = 100;
            localStorage.setItem('library_archive', JSON.stringify(this.archive));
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

            // جلب الكتب من المكتبة
            const books = await this.api.get('/library');
            this.books = Array.isArray(books) ? books.map(b => ({
                bookId: b.bookId || b.id,
                bookName: b.bookName || b.name || '',
                specializationId: b.specializationId,
                specializationName: b.specialization?.specializationName || b.specializationName || '—',
                levelId: b.levelId,
                levelName: b.level?.levelName || b.levelName || '—',
                semesterName: b.semesterName || '—',
                bookType: b.bookType || 'كتاب',
                teacherName: b.teacherName || '—',
                bookFilePath: b.bookFilePath || '',
                notes: b.notes || '',
                fileType: this.getFileType(b.bookFilePath)
            })) : [];

            // جلب التخصصات
            const specializations = await this.api.get('/specializations');
            this.specializations = Array.isArray(specializations) ? specializations : [];

            // جلب المستويات
            const levels = await this.api.get('/levels');
            this.levels = Array.isArray(levels) ? levels : [];

            this.filteredBooks = [...this.books];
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
    // 4. تحديد نوع الملف من المسار
    // ============================================================
    getFileType(filePath) {
        if (!filePath) return 'file';
        const ext = filePath.split('.').pop().toLowerCase();
        const types = {
            'pdf': 'pdf',
            'doc': 'word',
            'docx': 'word',
            'ppt': 'powerpoint',
            'pptx': 'powerpoint',
            'xls': 'excel',
            'xlsx': 'excel',
            'jpg': 'image',
            'jpeg': 'image',
            'png': 'image',
            'gif': 'image',
            'mp4': 'video',
            'avi': 'video',
            'mkv': 'video',
            'mp3': 'audio',
            'wav': 'audio',
            'txt': 'text',
            'zip': 'archive',
            'rar': 'archive'
        };
        return types[ext] || 'file';
    }

    // ============================================================
    // 5. تطبيق الفلاتر والبحث
    // ============================================================
    applyFilters() {
        let filtered = [...this.books];

        if (this.specializationFilter !== 'all') {
            filtered = filtered.filter(b => b.specializationId == this.specializationFilter);
        }

        if (this.levelFilter !== 'all') {
            filtered = filtered.filter(b => b.levelId == this.levelFilter);
        }

        if (this.semesterFilter !== 'all') {
            filtered = filtered.filter(b => b.semesterName === this.semesterFilter);
        }

        if (this.searchTerm) {
            const term = this.searchTerm.toLowerCase();
            filtered = filtered.filter(b =>
                b.bookName?.toLowerCase().includes(term) ||
                b.teacherName?.toLowerCase().includes(term) ||
                b.bookType?.toLowerCase().includes(term) ||
                b.notes?.toLowerCase().includes(term)
            );
        }

        this.filteredBooks = filtered;
    }

    // ============================================================
    // 6. التحقق من صحة البيانات
    // ============================================================
    validateBookName(value) {
        if (!value || value.trim() === '') {
            return { valid: false, msg: '❌ اسم الكتاب مطلوب' };
        }
        if (value.trim().length < 3) {
            return { valid: false, msg: '❌ اسم الكتاب يجب أن يكون 3 أحرف على الأقل' };
        }
        return { valid: true, msg: '✅ اسم كتاب صحيح' };
    }

    validateTeacherName(value) {
        if (value && value.trim().length < 2) {
            return { valid: false, msg: '❌ اسم المدرس يجب أن يكون حرفين على الأقل' };
        }
        return { valid: true, msg: '' };
    }

    // ============================================================
    // 7. عرض بطاقات الكتب (Card View)
    // ============================================================
    renderBookCards() {
        if (this.filteredBooks.length === 0) {
            return `
                <div class="library-empty">
                    <i class="fas fa-book-open"></i>
                    <h4>لا توجد كتب في المكتبة</h4>
                    <p>المكتبة الرقمية غير متوفرة حالياً، يرجى المحاولة لاحقاً</p>
                </div>
            `;
        }

        return this.filteredBooks.map((book, index) => {
            const fileIcon = this.getFileIcon(book.fileType);
            const typeColors = {
                'pdf': '#EF4444',
                'word': '#2563EB',
                'powerpoint': '#F59E0B',
                'excel': '#10B981',
                'image': '#8B5CF6',
                'video': '#EC4899',
                'audio': '#14B8A6',
                'text': '#64748B',
                'archive': '#F97316',
                'file': '#94A3B8'
            };
            const color = typeColors[book.fileType] || '#94A3B8';

            return `
                <div class="library-book-card" data-bookid="${book.bookId}">
                    <div class="book-cover" style="background: linear-gradient(135deg, #0A2647, #1B3A5C);">
                        <i class="fas ${fileIcon}" style="font-size: 3.5rem; color: rgba(255,255,255,0.8);"></i>
                        <span class="book-type-badge" style="background: ${color};">
                            <i class="fas ${fileIcon}"></i> ${book.bookType || 'كتاب'}
                        </span>
                        ${book.fileType === 'pdf' ? '<span class="book-file-badge">PDF</span>' : ''}
                    </div>
                    <div class="book-body">
                        <div class="book-title">${this.escapeHtml(book.bookName)}</div>
                        <div class="book-meta">
                            <span><i class="fas fa-user-tie"></i> ${this.escapeHtml(book.teacherName)}</span>
                            <span><i class="fas fa-graduation-cap"></i> ${this.escapeHtml(book.levelName)}</span>
                            <span><i class="fas fa-tag"></i> ${this.escapeHtml(book.specializationName)}</span>
                            <span><i class="fas fa-calendar-alt"></i> ${this.escapeHtml(book.semesterName)}</span>
                        </div>
                        ${book.notes ? `<div class="book-description">${this.escapeHtml(book.notes)}</div>` : ''}
                        <div class="book-actions">
                            ${book.bookFilePath ? `
                                <a href="${book.bookFilePath}" target="_blank" class="btn-library btn-view-book">
                                    <i class="fas fa-eye"></i> معاينة
                                </a>
                                <a href="${book.bookFilePath}" download class="btn-library btn-download">
                                    <i class="fas fa-download"></i> تحميل
                                </a>
                            ` : `
                                <span style="color: #94A3B8; font-size: 12px;">
                                    <i class="fas fa-exclamation-circle"></i> لا يوجد ملف
                                </span>
                            `}
                            <button class="btn-library btn-edit-book" data-bookid="${book.bookId}">
                                <i class="fas fa-edit"></i>
                            </button>
                            <button class="btn-library btn-delete-book" data-bookid="${book.bookId}">
                                <i class="fas fa-trash"></i>
                            </button>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    }

    getFileIcon(fileType) {
        const icons = {
            'pdf': 'fa-file-pdf',
            'word': 'fa-file-word',
            'powerpoint': 'fa-file-powerpoint',
            'excel': 'fa-file-excel',
            'image': 'fa-file-image',
            'video': 'fa-file-video',
            'audio': 'fa-file-audio',
            'text': 'fa-file-alt',
            'archive': 'fa-file-archive',
            'file': 'fa-file'
        };
        return icons[fileType] || 'fa-file';
    }

    updateBooks() {
        const container = document.getElementById('booksContainer');
        if (container) container.innerHTML = this.renderBookCards();
        this.updateStats();
        this.attachCardEvents();
    }

    updateStats() {
        const totalBooks = document.getElementById('totalBooks');
        const totalTypes = document.getElementById('totalTypes');
        const totalTeachers = document.getElementById('totalTeachers');

        if (totalBooks) totalBooks.textContent = this.books.length;

        if (totalTypes) {
            const types = new Set(this.books.map(b => b.bookType));
            totalTypes.textContent = types.size;
        }

        if (totalTeachers) {
            const teachers = new Set(this.books.map(b => b.teacherName).filter(t => t && t !== '—'));
            totalTeachers.textContent = teachers.size;
        }
    }

    attachCardEvents() {
        document.querySelectorAll('.btn-edit-book').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const bookId = parseInt(btn.dataset.bookid);
                this.showEditBookModal(bookId);
            });
        });

        document.querySelectorAll('.btn-delete-book').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const bookId = parseInt(btn.dataset.bookid);
                this.showDeleteBookModal(bookId);
            });
        });
    }

    // ============================================================
    // 8. عرض النموذج الرئيسي
    // ============================================================
    async show() {
        try {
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

            await this.loadData();
            const html = this.renderMainPage();
            this.container.innerHTML = html;
            this.attachEvents();
            this.populateFilters();
            this.updateBooks();

            if (typeof showToast === 'function') {
                showToast('📚 تم تحميل المكتبة بنجاح', 'info');
            }
        } catch (error) {
            console.error('خطأ في عرض المكتبة:', error);
            this.container.innerHTML = `
                <div class="empty-msg">
                    <i class="fas fa-exclamation-triangle"></i>
                    <h3>حدث خطأ</h3>
                    <p>فشل تحميل المكتبة: ${error.message}</p>
                </div>
            `;
        }
    }

    renderMainPage() {
        this.applyFilters();
        return `
            <div class="library-page">
                <style>
                    /* ===== التنسيق العام ===== */
                    .library-page {
                        padding: 20px;
                        background: linear-gradient(145deg, #F0F4F8 0%, #E8EEF5 100%);
                        border-radius: 16px;
                        font-family: 'Segoe UI', Tahoma, 'Cairo', sans-serif;
                        min-height: 400px;
                    }
                    
                    /* ===== رأس الصفحة ===== */
                    .library-page .page-header {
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
                    
                    .library-page .page-header h2 {
                        font-size: 1.2rem;
                        font-weight: 700;
                        color: #1E1E2D;
                        margin: 0;
                        display: flex;
                        align-items: center;
                        gap: 10px;
                    }
                    
                    .library-page .page-header h2 i {
                        color: #4A6FA5;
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
                    
                    /* ===== الإحصائيات ===== */
                    .library-stats {
                        display: grid;
                        grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
                        gap: 15px;
                        margin-bottom: 20px;
                    }
                    
                    .library-stats .stat-item {
                        background: white;
                        border-radius: 12px;
                        padding: 15px;
                        text-align: center;
                        border: 1px solid rgba(74, 111, 165, 0.06);
                        box-shadow: 0 2px 12px rgba(74, 111, 165, 0.04);
                    }
                    
                    .library-stats .stat-item .stat-number {
                        font-size: 1.5rem;
                        font-weight: 700;
                        color: #1E1E2D;
                    }
                    
                    .library-stats .stat-item .stat-label {
                        font-size: 0.75rem;
                        color: #64748B;
                        margin-top: 4px;
                    }
                    
                    .library-stats .stat-item .stat-icon {
                        font-size: 1.5rem;
                        color: #4A6FA5;
                        margin-bottom: 4px;
                    }
                    
                    /* ===== شريط البحث والفلاتر ===== */
                    .top-bar-wrapper {
                        display: flex;
                        flex-wrap: wrap;
                        gap: 12px;
                        margin-bottom: 16px;
                        align-items: center;
                        background: white;
                        padding: 16px 20px;
                        border-radius: 12px;
                        border: 1px solid rgba(74, 111, 165, 0.06);
                        box-shadow: 0 2px 12px rgba(74, 111, 165, 0.04);
                    }
                    
                    .filters-group {
                        display: flex;
                        flex-wrap: wrap;
                        gap: 12px;
                        flex: 1;
                    }
                    
                    .filters-group select,
                    .filters-group input {
                        padding: 8px 14px;
                        border: 2px solid #E2E8F0;
                        border-radius: 10px;
                        font-size: 0.85rem;
                        background: #F8FAFC;
                        transition: all 0.2s ease;
                        color: #1E1E2D;
                        min-width: 120px;
                        height: 38px;
                    }
                    
                    .filters-group select:focus,
                    .filters-group input:focus {
                        outline: none;
                        border-color: #4A6FA5;
                        box-shadow: 0 0 0 3px rgba(74, 111, 165, 0.08);
                        background: #FFFFFF;
                    }
                    
                    .search-input-wrapper {
                        display: flex;
                        align-items: center;
                        background: #F8FAFC;
                        border: 2px solid #E2E8F0;
                        border-radius: 10px;
                        padding: 0 12px;
                        flex: 1;
                        min-width: 200px;
                        transition: all 0.2s ease;
                        height: 38px;
                    }
                    
                    .search-input-wrapper:focus-within {
                        border-color: #4A6FA5;
                        box-shadow: 0 0 0 3px rgba(74, 111, 165, 0.08);
                        background: #FFFFFF;
                    }
                    
                    .search-input-wrapper i {
                        color: #94A3B8;
                        margin-left: 8px;
                    }
                    
                    .search-input-wrapper input {
                        border: none;
                        padding: 8px 0;
                        flex: 1;
                        outline: none;
                        font-size: 0.85rem;
                        background: transparent;
                        color: #1E1E2D;
                        height: 34px;
                    }
                    
                    .search-input-wrapper input::placeholder {
                        color: #94A3B8;
                    }
                    
                    .actions-group {
                        display: flex;
                        gap: 8px;
                        flex-wrap: wrap;
                    }
                    
                    .top-bar-btn {
                        padding: 8px 16px;
                        border-radius: 10px;
                        border: none;
                        cursor: pointer;
                        font-size: 0.85rem;
                        display: flex;
                        align-items: center;
                        gap: 6px;
                        transition: all 0.25s ease;
                        background: #E2E8F0;
                        color: #475569;
                        font-weight: 500;
                        height: 38px;
                    }
                    
                    .top-bar-btn:hover {
                        background: #CBD5E1;
                        transform: translateY(-1px);
                    }
                    
                    .top-bar-btn.primary {
                        background: linear-gradient(135deg, #4A6FA5, #6B8FC4);
                        color: white;
                    }
                    
                    .top-bar-btn.primary:hover {
                        background: linear-gradient(135deg, #3A5F95, #5B7FB4);
                        transform: translateY(-2px);
                        box-shadow: 0 4px 12px rgba(74, 111, 165, 0.3);
                    }
                    
                    .top-bar-btn.danger {
                        background: #EF4444;
                        color: white;
                    }
                    
                    .top-bar-btn.danger:hover {
                        background: #DC2626;
                    }
                    
                    /* ===== حاوية الكتب ===== */
                    .books-grid-container {
                        background: white;
                        border-radius: 12px;
                        padding: 20px;
                        border: 1px solid rgba(74, 111, 165, 0.06);
                        box-shadow: 0 2px 12px rgba(74, 111, 165, 0.04);
                        min-height: 300px;
                    }
                    
                    .library-grid {
                        display: grid;
                        grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
                        gap: 20px;
                    }
                    
                    /* ===== بطاقة الكتاب ===== */
                    .library-book-card {
                        background: white;
                        border-radius: 12px;
                        overflow: hidden;
                        transition: all 0.3s ease;
                        box-shadow: 0 2px 12px rgba(74, 111, 165, 0.04);
                        border: 1px solid rgba(74, 111, 165, 0.06);
                        display: flex;
                        flex-direction: column;
                    }
                    
                    .library-book-card:hover {
                        transform: translateY(-4px);
                        box-shadow: 0 8px 24px rgba(74, 111, 165, 0.12);
                        border-color: #4A6FA5;
                    }
                    
                    .library-book-card .book-cover {
                        height: 180px;
                        background: linear-gradient(135deg, #4A6FA5, #6B8FC4);
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        color: white;
                        position: relative;
                    }
                    
                    .library-book-card .book-cover .book-type-badge {
                        position: absolute;
                        top: 12px;
                        left: 12px;
                        background: rgba(255,255,255,0.2);
                        backdrop-filter: blur(4px);
                        padding: 4px 12px;
                        border-radius: 30px;
                        font-size: 0.7rem;
                        color: white;
                        display: flex;
                        align-items: center;
                        gap: 4px;
                    }
                    
                    .library-book-card .book-cover .book-file-badge {
                        position: absolute;
                        bottom: 12px;
                        right: 12px;
                        background: #EF4444;
                        padding: 2px 10px;
                        border-radius: 30px;
                        font-size: 0.7rem;
                        font-weight: 700;
                        color: white;
                    }
                    
                    .library-book-card .book-body {
                        padding: 16px 18px 18px;
                        flex: 1;
                        display: flex;
                        flex-direction: column;
                    }
                    
                    .library-book-card .book-title {
                        font-size: 1rem;
                        font-weight: 700;
                        color: #1E1E2D;
                        margin-bottom: 6px;
                        display: -webkit-box;
                        -webkit-line-clamp: 2;
                        -webkit-box-orient: vertical;
                        overflow: hidden;
                        min-height: 48px;
                    }
                    
                    .library-book-card .book-meta {
                        display: flex;
                        flex-wrap: wrap;
                        gap: 8px;
                        font-size: 0.75rem;
                        color: #64748B;
                        margin: 6px 0 10px 0;
                        border-bottom: 1px solid #F1F5F9;
                        padding-bottom: 8px;
                    }
                    
                    .library-book-card .book-meta span {
                        display: flex;
                        align-items: center;
                        gap: 4px;
                    }
                    
                    .library-book-card .book-meta i {
                        color: #4A6FA5;
                        font-size: 0.7rem;
                    }
                    
                    .library-book-card .book-description {
                        font-size: 0.8rem;
                        color: #64748B;
                        line-height: 1.5;
                        margin-bottom: 12px;
                        flex: 1;
                        display: -webkit-box;
                        -webkit-line-clamp: 2;
                        -webkit-box-orient: vertical;
                        overflow: hidden;
                        min-height: 38px;
                    }
                    
                    .library-book-card .book-actions {
                        display: flex;
                        gap: 8px;
                        margin-top: auto;
                        padding-top: 12px;
                        border-top: 1px solid #F1F5F9;
                        flex-wrap: wrap;
                    }
                    
                    .library-book-card .book-actions .btn-library {
                        padding: 5px 14px;
                        border-radius: 30px;
                        font-size: 0.75rem;
                        font-weight: 600;
                        text-decoration: none;
                        display: inline-flex;
                        align-items: center;
                        gap: 5px;
                        cursor: pointer;
                        border: none;
                        transition: all 0.25s ease;
                    }
                    
                    .library-book-card .book-actions .btn-view-book {
                        background: #4A6FA5;
                        color: white;
                    }
                    
                    .library-book-card .book-actions .btn-view-book:hover {
                        background: #3A5F95;
                        transform: translateY(-1px);
                    }
                    
                    .library-book-card .book-actions .btn-download {
                        background: #F8FAFC;
                        color: #4A6FA5;
                        border: 1px solid rgba(74, 111, 165, 0.12);
                    }
                    
                    .library-book-card .book-actions .btn-download:hover {
                        background: #4A6FA5;
                        color: white;
                        border-color: #4A6FA5;
                    }
                    
                    .library-book-card .book-actions .btn-edit-book {
                        background: #F59E0B;
                        color: white;
                    }
                    
                    .library-book-card .book-actions .btn-edit-book:hover {
                        background: #D97706;
                        transform: translateY(-1px);
                    }
                    
                    .library-book-card .book-actions .btn-delete-book {
                        background: #EF4444;
                        color: white;
                    }
                    
                    .library-book-card .book-actions .btn-delete-book:hover {
                        background: #DC2626;
                        transform: translateY(-1px);
                    }
                    
                    /* ===== حالة فارغة ===== */
                    .library-empty {
                        text-align: center;
                        padding: 60px 20px;
                        color: #94A3B8;
                    }
                    
                    .library-empty i {
                        font-size: 3.5rem;
                        color: #CBD5E1;
                        margin-bottom: 15px;
                    }
                    
                    .library-empty h4 {
                        color: #64748B;
                        margin-bottom: 5px;
                    }
                    
                    .library-empty p {
                        font-size: 0.85rem;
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
                    
                    /* ===== النوافذ المنبثقة (Modal) ===== */
                    .modal-overlay {
                        position: fixed;
                        top: 0;
                        left: 0;
                        width: 100%;
                        height: 100%;
                        background: rgba(0, 0, 0, 0.5);
                        backdrop-filter: blur(4px);
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        z-index: 9999;
                    }
                    
                    .modal-box {
                        background: white;
                        border-radius: 16px;
                        padding: 0;
                        max-width: 550px;
                        width: 95%;
                        max-height: 90vh;
                        overflow-y: auto;
                        box-shadow: 0 20px 60px rgba(0, 0, 0, 0.2);
                        animation: modalFadeIn 0.3s ease;
                    }
                    
                    @keyframes modalFadeIn {
                        from { opacity: 0; transform: translateY(-20px) scale(0.95); }
                        to { opacity: 1; transform: translateY(0) scale(1); }
                    }
                    
                    .modal-header {
                        padding: 18px 24px;
                        border-bottom: 2px solid #F1F5F9;
                        display: flex;
                        justify-content: space-between;
                        align-items: center;
                        background: linear-gradient(135deg, #4A6FA5, #6B8FC4);
                        border-radius: 16px 16px 0 0;
                    }
                    
                    .modal-header h3 {
                        font-size: 1.1rem;
                        font-weight: 700;
                        color: white;
                        margin: 0;
                        display: flex;
                        align-items: center;
                        gap: 8px;
                    }
                    
                    .modal-header h3 i {
                        color: #E8C84A;
                    }
                    
                    .modal-header .close-modal {
                        background: rgba(255,255,255,0.15);
                        border: none;
                        font-size: 1.2rem;
                        cursor: pointer;
                        color: white;
                        width: 32px;
                        height: 32px;
                        border-radius: 50%;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        transition: all 0.25s ease;
                    }
                    
                    .modal-header .close-modal:hover {
                        background: #E8C84A;
                        color: #1E1E2D;
                        transform: rotate(90deg);
                    }
                    
                    .modal-body {
                        padding: 24px;
                    }
                    
                    .modal-footer {
                        padding: 16px 24px;
                        border-top: 1px solid #F1F5F9;
                        display: flex;
                        gap: 12px;
                        justify-content: center;
                        background: #F8FAFC;
                        border-radius: 0 0 16px 16px;
                    }
                    
                    /* ===== حقول النموذج ===== */
                    .form-group {
                        margin-bottom: 15px;
                    }
                    
                    .form-group label {
                        font-size: 0.85rem;
                        font-weight: 500;
                        color: #475569;
                        margin-bottom: 4px;
                        display: block;
                    }
                    
                    .form-group label .required {
                        color: #EF4444;
                    }
                    
                    /* ===== إصلاح مشكلة اللون الوردي عند الكتابة ===== */
                    .form-group .form-input,
                    .form-group input,
                    .form-group select,
                    .form-group textarea {
                        padding: 10px 14px;
                        border: 2px solid #E2E8F0;
                        border-radius: 10px;
                        font-size: 0.9rem;
                        transition: all 0.2s ease;
                        background: #FFFFFF !important;
                        color: #1E1E2D !important;
                        width: 100%;
                        box-sizing: border-box;
                        font-family: inherit;
                    }
                    
                    .form-group .form-input:focus,
                    .form-group input:focus,
                    .form-group select:focus,
                    .form-group textarea:focus {
                        outline: none;
                        border-color: #4A6FA5;
                        box-shadow: 0 0 0 3px rgba(74, 111, 165, 0.08);
                        background: #FFFFFF !important;
                        color: #1E1E2D !important;
                    }
                    
                    .form-group textarea {
                        resize: vertical;
                        min-height: 60px;
                    }
                    
                    /* منع Autofill في Chrome */
                    .form-group input:-webkit-autofill,
                    .form-group input:-webkit-autofill:hover,
                    .form-group input:-webkit-autofill:focus,
                    .form-group input:-webkit-autofill:active {
                        -webkit-box-shadow: 0 0 0 30px #FFFFFF inset !important;
                        -webkit-text-fill-color: #1E1E2D !important;
                        background: #FFFFFF !important;
                        background-color: #FFFFFF !important;
                    }
                    
                    .form-group input:-moz-autofill {
                        box-shadow: 0 0 0 30px #FFFFFF inset !important;
                        -moz-text-fill-color: #1E1E2D !important;
                        background: #FFFFFF !important;
                        background-color: #FFFFFF !important;
                    }
                    
                    /* عند التحديد */
                    .form-group input::selection,
                    .form-group select::selection,
                    .form-group textarea::selection {
                        background: #4A6FA5 !important;
                        color: #FFFFFF !important;
                    }
                    
                    .form-group input::-moz-selection,
                    .form-group select::-moz-selection,
                    .form-group textarea::-moz-selection {
                        background: #4A6FA5 !important;
                        color: #FFFFFF !important;
                    }
                    
                    .error-msg {
                        color: #EF4444;
                        font-size: 0.8rem;
                        margin-top: 4px;
                        display: none;
                    }
                    
                    .error-msg.show {
                        display: block;
                    }
                    
                    .form-errors {
                        background: #FEE2E2;
                        color: #991B1B;
                        padding: 12px;
                        border-radius: 8px;
                        margin-bottom: 15px;
                        border: 1px solid #EF4444;
                        display: none;
                    }
                    
                    .form-errors div {
                        margin-bottom: 2px;
                    }
                    
                    /* ===== الأزرار في النوافذ ===== */
                    .btn {
                        padding: 10px 24px;
                        border-radius: 10px;
                        border: none;
                        cursor: pointer;
                        font-size: 0.9rem;
                        font-weight: 600;
                        display: inline-flex;
                        align-items: center;
                        gap: 8px;
                        transition: all 0.25s ease;
                    }
                    
                    .btn-primary {
                        background: linear-gradient(135deg, #4A6FA5, #6B8FC4);
                        color: white;
                    }
                    
                    .btn-primary:hover {
                        background: linear-gradient(135deg, #3A5F95, #5B7FB4);
                        transform: translateY(-2px);
                        box-shadow: 0 4px 12px rgba(74, 111, 165, 0.3);
                    }
                    
                    .btn-primary:disabled {
                        opacity: 0.6;
                        cursor: not-allowed;
                        transform: none !important;
                    }
                    
                    .btn-cancel {
                        background: #E2E8F0;
                        color: #475569;
                    }
                    
                    .btn-cancel:hover {
                        background: #CBD5E1;
                        transform: translateY(-1px);
                    }
                    
                    .btn-danger {
                        background: #EF4444;
                        color: white;
                    }
                    
                    .btn-danger:hover {
                        background: #DC2626;
                        transform: translateY(-1px);
                    }
                    
                    .btn-danger:disabled {
                        opacity: 0.6;
                        cursor: not-allowed;
                        transform: none !important;
                    }
                    
                    /* ===== استجابة للشاشات الصغيرة ===== */
                    @media (max-width: 768px) {
                        .library-page { padding: 12px; }
                        .page-header { flex-direction: column; align-items: stretch; text-align: center; }
                        .top-bar-wrapper { flex-direction: column; align-items: stretch; }
                        .filters-group { flex-direction: column; }
                        .filters-group select { width: 100%; min-width: unset; }
                        .search-input-wrapper { min-width: 100%; }
                        .actions-group { width: 100%; justify-content: center; }
                        .library-grid { grid-template-columns: 1fr; }
                        .library-stats { grid-template-columns: repeat(2, 1fr); }
                        .modal-box { width: 95%; max-width: 100%; margin: 10px; }
                    }
                    
                    @media (max-width: 480px) {
                        .library-stats { grid-template-columns: 1fr 1fr; }
                        .library-stats .stat-item .stat-number { font-size: 1.2rem; }
                        .page-header h2 { font-size: 1rem; flex-wrap: wrap; justify-content: center; }
                        .modal-box { padding: 0; }
                        .modal-body { padding: 16px; }
                    }
                    
                    /* ===== دعم الوضع المظلم ===== */
                    @media (prefers-color-scheme: dark) {
                        .library-page { background: linear-gradient(145deg, #142026 0%, #1A2A32 100%); }
                        .library-page .page-header { background: #1A2A32; border-color: rgba(255,255,255,0.04); }
                        .library-page .page-header h2 { color: #E8EEF5; }
                        .top-bar-wrapper { background: #1A2A32; border-color: rgba(255,255,255,0.04); }
                        .filters-group select { background: #142026; border-color: #2D3B4A; color: #A8BCCE; }
                        .filters-group select:focus { border-color: #E8C84A; background: #1A2A32; }
                        .search-input-wrapper { background: #142026; border-color: #2D3B4A; }
                        .search-input-wrapper:focus-within { background: #1A2A32; border-color: #E8C84A; }
                        .search-input-wrapper input { color: #E8EEF5; }
                        .search-input-wrapper input::placeholder { color: #6A7A8A; }
                        .books-grid-container { background: #1A2A32; border-color: rgba(255,255,255,0.04); }
                        .library-stats .stat-item { background: #1A2A32; border-color: rgba(255,255,255,0.04); }
                        .library-stats .stat-item .stat-number { color: #E8EEF5; }
                        .library-book-card { background: #1A2A32; border-color: rgba(255,255,255,0.04); }
                        .library-book-card:hover { border-color: #E8C84A; }
                        .library-book-card .book-title { color: #E8EEF5; }
                        .library-book-card .book-meta { color: #A8BCCE; border-color: rgba(255,255,255,0.04); }
                        .library-book-card .book-description { color: #A8BCCE; }
                        .library-book-card .book-actions { border-color: rgba(255,255,255,0.04); }
                        .page-footer { background: #1A2A32; border-color: rgba(255,255,255,0.04); color: #A8BCCE; }
                        .modal-overlay { background: rgba(0, 0, 0, 0.7); }
                        .modal-box { background: #1A2A32; }
                        .modal-header { background: linear-gradient(135deg, #1A2A32, #2D3B4A); border-bottom-color: rgba(255,255,255,0.04); }
                        .modal-header h3 { color: #E8EEF5; }
                        .modal-body { background: #1A2A32; }
                        .modal-footer { background: #142026; border-color: rgba(255,255,255,0.04); }
                        .form-group label { color: #A8BCCE; }
                        .form-group .form-input,
                        .form-group input,
                        .form-group select,
                        .form-group textarea {
                            background: #142026 !important;
                            border-color: #2D3B4A;
                            color: #E8EEF5 !important;
                        }
                        .form-group .form-input:focus,
                        .form-group input:focus,
                        .form-group select:focus,
                        .form-group textarea:focus {
                            background: #1A2A32 !important;
                            border-color: #E8C84A;
                            color: #E8EEF5 !important;
                        }
                        .form-group input:-webkit-autofill,
                        .form-group input:-webkit-autofill:hover,
                        .form-group input:-webkit-autofill:focus,
                        .form-group input:-webkit-autofill:active {
                            -webkit-box-shadow: 0 0 0 30px #142026 inset !important;
                            -webkit-text-fill-color: #E8EEF5 !important;
                            background: #142026 !important;
                            background-color: #142026 !important;
                        }
                        .form-group input:-moz-autofill {
                            box-shadow: 0 0 0 30px #142026 inset !important;
                            -moz-text-fill-color: #E8EEF5 !important;
                            background: #142026 !important;
                            background-color: #142026 !important;
                        }
                        .back-button { border-color: rgba(232, 200, 74, 0.15); color: #E8C84A; }
                        .back-button:hover { background: #E8C84A; color: #1A2A32; }
                        .top-bar-btn { background: #2D3B4A; color: #A8BCCE; }
                        .top-bar-btn:hover { background: #3A4A5A; }
                        .top-bar-btn.primary { background: linear-gradient(135deg, #4A6FA5, #6B8FC4); }
                        .top-bar-btn.primary:hover { background: linear-gradient(135deg, #3A5F95, #5B7FB4); }
                        .btn-primary { background: linear-gradient(135deg, #4A6FA5, #6B8FC4); }
                        .btn-primary:hover { background: linear-gradient(135deg, #3A5F95, #5B7FB4); }
                        .btn-cancel { background: #2D3B4A; color: #A8BCCE; }
                        .btn-cancel:hover { background: #3A4A5A; }
                        .btn-danger { background: #DC2626; }
                        .btn-danger:hover { background: #B91C1C; }
                    }
                </style>

                <!-- ===== رأس الصفحة ===== -->
                <div class="page-header">
                    <h2><i class="fas fa-landmark"></i> المكتبة الرقمية</h2>
                    <button class="back-button" id="backToAdminBtn"><i class="fas fa-arrow-right"></i> رجوع</button>
                </div>

                <!-- ===== الإحصائيات ===== -->
                <div class="library-stats">
                    <div class="stat-item">
                        <div class="stat-icon"><i class="fas fa-book"></i></div>
                        <div class="stat-number" id="totalBooks">${this.books.length}</div>
                        <div class="stat-label">📚 إجمالي الكتب</div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-icon"><i class="fas fa-tags"></i></div>
                        <div class="stat-number" id="totalTypes">${new Set(this.books.map(b => b.bookType)).size}</div>
                        <div class="stat-label">🏷️ أنواع الكتب</div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-icon"><i class="fas fa-user-tie"></i></div>
                        <div class="stat-number" id="totalTeachers">${new Set(this.books.map(b => b.teacherName).filter(t => t && t !== '—')).size}</div>
                        <div class="stat-label">👨‍🏫 المدرسون</div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-icon"><i class="fas fa-file-pdf"></i></div>
                        <div class="stat-number">${this.books.filter(b => b.fileType === 'pdf').length}</div>
                        <div class="stat-label">📄 كتب PDF</div>
                    </div>
                </div>

                <!-- ===== شريط البحث والفلاتر ===== -->
                <div class="top-bar-wrapper">
                    <div class="filters-group">
                        <div class="search-input-wrapper">
                            <i class="fas fa-search"></i>
                            <input type="text" id="bookSearch" placeholder="بحث باسم الكتاب أو المدرس...">
                        </div>
                        <select id="specializationFilter">
                            <option value="all">📚 جميع التخصصات</option>
                        </select>
                        <select id="levelFilter">
                            <option value="all">📖 جميع المستويات</option>
                        </select>
                        <select id="semesterFilter">
                            <option value="all">📅 جميع الفصول</option>
                            <option value="الفصل الأول">الفصل الأول</option>
                            <option value="الفصل الثاني">الفصل الثاني</option>
                        </select>
                    </div>
                    <div class="actions-group">
                        <button class="top-bar-btn primary" id="addBookBtn"><i class="fas fa-plus"></i> إضافة كتاب</button>
                        <button class="top-bar-btn" id="showArchiveBtn"><i class="fas fa-archive"></i> أرشيف</button>
                    </div>
                </div>

                <!-- ===== بطاقات الكتب ===== -->
                <div class="books-grid-container">
                    <div class="library-grid" id="booksContainer">
                        ${this.renderBookCards()}
                    </div>
                </div>

                <!-- ===== تذييل الصفحة ===== -->
                <div class="page-footer">
                    <span><i class="fas fa-info-circle"></i> إجمالي ${this.filteredBooks.length} كتاب</span>
                    <span>${this.filteredBooks.length > 0 ? `عرض ${this.filteredBooks.length} من ${this.books.length}` : ''}</span>
                </div>
            </div>
        `;
    }

    // ============================================================
    // 9. ملء الفلاتر من قاعدة البيانات
    // ============================================================
    populateFilters() {
        const specializationSelect = document.getElementById('specializationFilter');
        if (specializationSelect && this.specializations.length > 0) {
            this.specializations.forEach(spec => {
                const option = document.createElement('option');
                option.value = spec.specializationId || spec.id;
                option.textContent = spec.specializationName || spec.name || 'تخصص';
                specializationSelect.appendChild(option);
            });
        }

        const levelSelect = document.getElementById('levelFilter');
        if (levelSelect && this.levels.length > 0) {
            this.levels.forEach(level => {
                const option = document.createElement('option');
                option.value = level.levelId || level.id;
                const specName = level.specialization?.specializationName || level.specializationName || '';
                option.textContent = `${level.levelName || level.name || 'مستوى'} ${specName ? `(${specName})` : ''}`;
                levelSelect.appendChild(option);
            });
        }
    }

    // ============================================================
    // 10. ربط الأحداث
    // ============================================================
    attachEvents() {
        // البحث
        const searchInput = document.getElementById('bookSearch');
        if (searchInput) {
            let timeout;
            searchInput.addEventListener('input', (e) => {
                clearTimeout(timeout);
                timeout = setTimeout(() => {
                    this.searchTerm = e.target.value;
                    this.applyFilters();
                    this.updateBooks();
                }, 300);
            });
        }

        // فلاتر
        document.getElementById('specializationFilter')?.addEventListener('change', (e) => {
            this.specializationFilter = e.target.value;
            this.applyFilters();
            this.updateBooks();
        });

        document.getElementById('levelFilter')?.addEventListener('change', (e) => {
            this.levelFilter = e.target.value;
            this.applyFilters();
            this.updateBooks();
        });

        document.getElementById('semesterFilter')?.addEventListener('change', (e) => {
            this.semesterFilter = e.target.value;
            this.applyFilters();
            this.updateBooks();
        });

        // أزرار العمليات
        document.getElementById('addBookBtn')?.addEventListener('click', () => this.showAddBookModal());
        document.getElementById('showArchiveBtn')?.addEventListener('click', () => this.showArchiveModal());
        document.getElementById('backToAdminBtn')?.addEventListener('click', () => this.goBack());
    }

    // ============================================================
    // 11. عرض نافذة إضافة كتاب
    // ============================================================
    showAddBookModal() {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-box" style="max-width: 550px;">
                <div class="modal-header">
                    <h3><i class="fas fa-plus"></i> إضافة كتاب جديد</h3>
                    <button class="close-modal"><i class="fas fa-times"></i></button>
                </div>
                <div class="modal-body">
                    <form id="addBookForm">
                        <div class="form-group">
                            <label>اسم الكتاب <span class="required">*</span></label>
                            <input type="text" id="bookName" class="form-input" placeholder="أدخل اسم الكتاب">
                            <div class="error-msg" id="bookNameError"></div>
                        </div>

                        <div class="form-group">
                            <label>التخصص <span class="required">*</span></label>
                            <select id="bookSpecializationId" class="form-input">
                                <option value="">اختر التخصص</option>
                                ${this.specializations.map(s =>
            `<option value="${s.specializationId}">${s.specializationName}</option>`
        ).join('')}
                            </select>
                            <div class="error-msg" id="bookSpecializationError"></div>
                        </div>

                        <div class="form-group">
                            <label>المستوى <span class="required">*</span></label>
                            <select id="bookLevelId" class="form-input">
                                <option value="">اختر المستوى</option>
                            </select>
                            <div class="error-msg" id="bookLevelError"></div>
                        </div>

                        <div class="form-row" style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px;">
                            <div class="form-group">
                                <label>الفصل الدراسي <span class="required">*</span></label>
                                <select id="bookSemesterName" class="form-input">
                                    <option value="">اختر الفصل</option>
                                    <option value="الفصل الأول">الفصل الأول</option>
                                    <option value="الفصل الثاني">الفصل الثاني</option>
                                </select>
                                <div class="error-msg" id="bookSemesterError"></div>
                            </div>
                            <div class="form-group">
                                <label>نوع الكتاب</label>
                                <select id="bookType" class="form-input">
                                    <option value="كتاب جامعي">كتاب جامعي</option>
                                    <option value="مرجع">مرجع</option>
                                    <option value="مذكرة">مذكرة</option>
                                    <option value="دليل">دليل</option>
                                    <option value="بحث">بحث</option>
                                    <option value="مقال">مقال</option>
                                    <option value="PDF">PDF</option>
                                </select>
                            </div>
                        </div>

                        <div class="form-group">
                            <label>اسم المدرس</label>
                            <input type="text" id="bookTeacherName" class="form-input" placeholder="اسم المدرس (اختياري)">
                            <div class="error-msg" id="bookTeacherError"></div>
                        </div>

                        <div class="form-group">
                            <label>مسار الملف</label>
                            <input type="text" id="bookFilePath" class="form-input" placeholder="رابط الملف (اختياري)">
                            <small style="color: #94A3B8;">مثال: /uploads/books/book.pdf أو رابط خارجي</small>
                        </div>

                        <div class="form-group">
                            <label>ملاحظات</label>
                            <textarea id="bookNotes" class="form-input" rows="2" placeholder="ملاحظات إضافية (اختياري)"></textarea>
                        </div>

                        <div class="modal-actions" style="display: flex; gap: 12px; margin-top: 20px; justify-content: flex-end;">
                            <button type="button" class="btn btn-cancel">إلغاء</button>
                            <button type="submit" class="btn btn-primary"><i class="fas fa-save"></i> إضافة</button>
                        </div>
                    </form>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        const closeModal = () => modal.remove();
        modal.querySelector('.close-modal').addEventListener('click', closeModal);
        modal.querySelector('.btn-cancel').addEventListener('click', closeModal);
        modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

        // تغيير المستويات حسب التخصص
        const specializationSelect = modal.querySelector('#bookSpecializationId');
        const levelSelect = modal.querySelector('#bookLevelId');

        const populateLevels = (specId) => {
            levelSelect.innerHTML = '<option value="">اختر المستوى</option>';
            if (specId) {
                const filteredLevels = this.levels.filter(l => l.specializationId == specId);
                filteredLevels.forEach(level => {
                    const option = document.createElement('option');
                    option.value = level.levelId || level.id;
                    option.textContent = level.levelName || level.name || 'مستوى';
                    levelSelect.appendChild(option);
                });
            }
        };

        specializationSelect.addEventListener('change', () => {
            populateLevels(specializationSelect.value);
        });

        const form = modal.querySelector('#addBookForm');
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            await this.handleAddBook(form, closeModal);
        });
    }

    // ============================================================
    // 12. معالجة إضافة كتاب
    // ============================================================
    async handleAddBook(form, closeModal) {
        if (this.isSubmitting) return;
        this.isSubmitting = true;

        const submitBtn = form.querySelector('[type="submit"]');
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="fas fa-spinner fa-pulse"></i> جاري الإضافة...';

        const bookName = document.getElementById('bookName').value.trim();
        const specializationId = document.getElementById('bookSpecializationId').value;
        const levelId = document.getElementById('bookLevelId').value;
        const semesterName = document.getElementById('bookSemesterName').value;
        const bookType = document.getElementById('bookType').value;
        const teacherName = document.getElementById('bookTeacherName').value.trim();
        const bookFilePath = document.getElementById('bookFilePath').value.trim();
        const notes = document.getElementById('bookNotes').value.trim();

        const errors = [];
        const nameResult = this.validateBookName(bookName);
        if (!nameResult.valid) errors.push(nameResult.msg);

        if (!specializationId) errors.push('❌ الرجاء اختيار التخصص');
        if (!levelId) errors.push('❌ الرجاء اختيار المستوى');
        if (!semesterName) errors.push('❌ الرجاء اختيار الفصل الدراسي');

        const teacherResult = this.validateTeacherName(teacherName);
        if (!teacherResult.valid) errors.push(teacherResult.msg);

        if (errors.length > 0) {
            this.showFormErrors(form, errors);
            submitBtn.disabled = false;
            submitBtn.innerHTML = '<i class="fas fa-save"></i> إضافة';
            this.isSubmitting = false;
            return;
        }

        try {
            const data = {
                bookName: bookName,
                specializationId: parseInt(specializationId),
                levelId: parseInt(levelId),
                semesterName: semesterName,
                bookType: bookType || null,
                teacherName: teacherName || null,
                bookFilePath: bookFilePath || null,
                notes: notes || null
            };

            const result = await this.api.post('/library', data);

            if (result && result.bookId) {
                this.saveToArchive(bookName, 'إضافة كتاب', `النوع: ${bookType} - المدرس: ${teacherName || 'غير محدد'}`);

                if (typeof showToast === 'function') {
                    showToast('✅ تم إضافة الكتاب بنجاح', 'success');
                }

                closeModal();
                await this.loadData();
                this.updateBooks();
                this.populateFilters();
            } else {
                const errorMsg = result?.message || result?.error || '❌ فشل إضافة الكتاب';
                if (typeof showErrorMessage === 'function') {
                    showErrorMessage(errorMsg);
                } else {
                    alert(errorMsg);
                }
            }
        } catch (error) {
            console.error('❌ خطأ في إضافة الكتاب:', error);
            let errorMsg = '❌ حدث خطأ غير متوقع';
            if (error.message) {
                errorMsg = error.message;
            }
            if (typeof showErrorMessage === 'function') {
                showErrorMessage(errorMsg);
            } else {
                alert(errorMsg);
            }
        }

        submitBtn.disabled = false;
        submitBtn.innerHTML = '<i class="fas fa-save"></i> إضافة';
        this.isSubmitting = false;
    }

    // ============================================================
    // 13. عرض نافذة تعديل كتاب
    // ============================================================
    showEditBookModal(bookId) {
        const book = this.books.find(b => b.bookId === bookId);
        if (!book) {
            if (typeof showErrorMessage === 'function') {
                showErrorMessage('❌ الكتاب غير موجود');
            }
            return;
        }

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-box" style="max-width: 550px;">
                <div class="modal-header">
                    <h3><i class="fas fa-edit"></i> تعديل الكتاب</h3>
                    <button class="close-modal"><i class="fas fa-times"></i></button>
                </div>
                <div class="modal-body">
                    <form id="editBookForm">
                        <div class="form-group">
                            <label>اسم الكتاب <span class="required">*</span></label>
                            <input type="text" id="editBookName" class="form-input" value="${this.escapeHtml(book.bookName)}">
                            <div class="error-msg" id="editBookNameError"></div>
                        </div>

                        <div class="form-group">
                            <label>التخصص <span class="required">*</span></label>
                            <select id="editBookSpecializationId" class="form-input">
                                <option value="">اختر التخصص</option>
                                ${this.specializations.map(s =>
            `<option value="${s.specializationId}" ${s.specializationId == book.specializationId ? 'selected' : ''}>${s.specializationName}</option>`
        ).join('')}
                            </select>
                            <div class="error-msg" id="editBookSpecializationError"></div>
                        </div>

                        <div class="form-group">
                            <label>المستوى <span class="required">*</span></label>
                            <select id="editBookLevelId" class="form-input">
                                <option value="">اختر المستوى</option>
                            </select>
                            <div class="error-msg" id="editBookLevelError"></div>
                        </div>

                        <div class="form-row" style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px;">
                            <div class="form-group">
                                <label>الفصل الدراسي <span class="required">*</span></label>
                                <select id="editBookSemesterName" class="form-input">
                                    <option value="الفصل الأول" ${book.semesterName === 'الفصل الأول' ? 'selected' : ''}>الفصل الأول</option>
                                    <option value="الفصل الثاني" ${book.semesterName === 'الفصل الثاني' ? 'selected' : ''}>الفصل الثاني</option>
                                </select>
                                <div class="error-msg" id="editBookSemesterError"></div>
                            </div>
                            <div class="form-group">
                                <label>نوع الكتاب</label>
                                <select id="editBookType" class="form-input">
                                    <option value="كتاب جامعي" ${book.bookType === 'كتاب جامعي' ? 'selected' : ''}>كتاب جامعي</option>
                                    <option value="مرجع" ${book.bookType === 'مرجع' ? 'selected' : ''}>مرجع</option>
                                    <option value="مذكرة" ${book.bookType === 'مذكرة' ? 'selected' : ''}>مذكرة</option>
                                    <option value="دليل" ${book.bookType === 'دليل' ? 'selected' : ''}>دليل</option>
                                    <option value="بحث" ${book.bookType === 'بحث' ? 'selected' : ''}>بحث</option>
                                    <option value="مقال" ${book.bookType === 'مقال' ? 'selected' : ''}>مقال</option>
                                    <option value="PDF" ${book.bookType === 'PDF' ? 'selected' : ''}>PDF</option>
                                </select>
                            </div>
                        </div>

                        <div class="form-group">
                            <label>اسم المدرس</label>
                            <input type="text" id="editBookTeacherName" class="form-input" value="${this.escapeHtml(book.teacherName !== '—' ? book.teacherName : '')}">
                            <div class="error-msg" id="editBookTeacherError"></div>
                        </div>

                        <div class="form-group">
                            <label>مسار الملف</label>
                            <input type="text" id="editBookFilePath" class="form-input" value="${this.escapeHtml(book.bookFilePath)}">
                            <small style="color: #94A3B8;">مثال: /uploads/books/book.pdf أو رابط خارجي</small>
                        </div>

                        <div class="form-group">
                            <label>ملاحظات</label>
                            <textarea id="editBookNotes" class="form-input" rows="2">${this.escapeHtml(book.notes)}</textarea>
                        </div>

                        <div class="modal-actions" style="display: flex; gap: 12px; margin-top: 20px; justify-content: flex-end;">
                            <button type="button" class="btn btn-cancel">إلغاء</button>
                            <button type="submit" class="btn btn-primary"><i class="fas fa-save"></i> حفظ التعديلات</button>
                        </div>
                    </form>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        const closeModal = () => modal.remove();
        modal.querySelector('.close-modal').addEventListener('click', closeModal);
        modal.querySelector('.btn-cancel').addEventListener('click', closeModal);
        modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

        // تغيير المستويات حسب التخصص
        const specializationSelect = modal.querySelector('#editBookSpecializationId');
        const levelSelect = modal.querySelector('#editBookLevelId');

        const populateLevels = (specId, selectedLevelId) => {
            levelSelect.innerHTML = '<option value="">اختر المستوى</option>';
            if (specId) {
                const filteredLevels = this.levels.filter(l => l.specializationId == specId);
                filteredLevels.forEach(level => {
                    const option = document.createElement('option');
                    option.value = level.levelId || level.id;
                    option.textContent = level.levelName || level.name || 'مستوى';
                    if (level.levelId == selectedLevelId) option.selected = true;
                    levelSelect.appendChild(option);
                });
            }
        };

        populateLevels(specializationSelect.value, book.levelId);

        specializationSelect.addEventListener('change', () => {
            populateLevels(specializationSelect.value, null);
        });

        const form = modal.querySelector('#editBookForm');
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            await this.handleEditBook(bookId, form, closeModal);
        });
    }

    // ============================================================
    // 14. معالجة تعديل كتاب
    // ============================================================
    async handleEditBook(bookId, form, closeModal) {
        if (this.isSubmitting) return;
        this.isSubmitting = true;

        const submitBtn = form.querySelector('[type="submit"]');
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="fas fa-spinner fa-pulse"></i> جاري الحفظ...';

        const bookName = document.getElementById('editBookName').value.trim();
        const specializationId = document.getElementById('editBookSpecializationId').value;
        const levelId = document.getElementById('editBookLevelId').value;
        const semesterName = document.getElementById('editBookSemesterName').value;
        const bookType = document.getElementById('editBookType').value;
        const teacherName = document.getElementById('editBookTeacherName').value.trim();
        const bookFilePath = document.getElementById('editBookFilePath').value.trim();
        const notes = document.getElementById('editBookNotes').value.trim();

        const errors = [];
        const nameResult = this.validateBookName(bookName);
        if (!nameResult.valid) errors.push(nameResult.msg);

        if (!specializationId) errors.push('❌ الرجاء اختيار التخصص');
        if (!levelId) errors.push('❌ الرجاء اختيار المستوى');
        if (!semesterName) errors.push('❌ الرجاء اختيار الفصل الدراسي');

        const teacherResult = this.validateTeacherName(teacherName);
        if (!teacherResult.valid) errors.push(teacherResult.msg);

        if (errors.length > 0) {
            this.showFormErrors(form, errors);
            submitBtn.disabled = false;
            submitBtn.innerHTML = '<i class="fas fa-save"></i> حفظ التعديلات';
            this.isSubmitting = false;
            return;
        }

        try {
            const data = {
                bookName: bookName,
                specializationId: parseInt(specializationId),
                levelId: parseInt(levelId),
                semesterName: semesterName,
                bookType: bookType || null,
                teacherName: teacherName || null,
                bookFilePath: bookFilePath || null,
                notes: notes || null
            };

            const result = await this.api.put(`/library/${bookId}`, data);

            if (result) {
                const oldBook = this.books.find(b => b.bookId === bookId);
                this.saveToArchive(bookName, 'تعديل كتاب', `الكتاب القديم: ${oldBook?.bookName || ''}`);

                if (typeof showToast === 'function') {
                    showToast('✅ تم تعديل الكتاب بنجاح', 'success');
                }

                closeModal();
                await this.loadData();
                this.updateBooks();
                this.populateFilters();
            } else {
                if (typeof showErrorMessage === 'function') {
                    showErrorMessage('❌ فشل تعديل الكتاب');
                }
            }
        } catch (error) {
            console.error('خطأ في تعديل الكتاب:', error);
            if (typeof showErrorMessage === 'function') {
                showErrorMessage('❌ حدث خطأ: ' + error.message);
            }
        }

        submitBtn.disabled = false;
        submitBtn.innerHTML = '<i class="fas fa-save"></i> حفظ التعديلات';
        this.isSubmitting = false;
    }

    // ============================================================
    // 15. عرض نافذة حذف كتاب
    // ============================================================
    showDeleteBookModal(bookId) {
        const book = this.books.find(b => b.bookId === bookId);
        if (!book) return;

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-box" style="max-width: 450px;">
                <div class="modal-header" style="background: #EF4444;">
                    <h3 style="color: white;"><i class="fas fa-exclamation-triangle"></i> تأكيد الحذف</h3>
                    <button class="close-modal" style="color: white;"><i class="fas fa-times"></i></button>
                </div>
                <div class="modal-body">
                    <p style="font-size: 15px; color: #475569; text-align: center;">
                        هل أنت متأكد من حذف الكتاب التالي؟
                    </p>
                    <div style="background: #FEE2E2; padding: 12px; border-radius: 10px; text-align: center; margin: 10px 0; border: 1px solid #FCA5A5;">
                        <strong style="color: #991B1B; font-size: 16px;">${this.escapeHtml(book.bookName)}</strong>
                        <div style="font-size: 13px; color: #991B1B; margin-top: 4px;">
                            ${this.escapeHtml(book.teacherName !== '—' ? `المدرس: ${book.teacherName}` : '')}
                        </div>
                    </div>
                    <div style="background: #FEF3C7; padding: 10px; border-radius: 8px; text-align: center; border: 1px solid #FCD34D; margin-top: 10px;">
                        <i class="fas fa-info-circle" style="color: #D97706;"></i>
                        <span style="color: #92400E; font-size: 14px;">هذا الإجراء لا يمكن التراجع عنه!</span>
                    </div>
                </div>
                <div class="modal-footer" style="display: flex; gap: 12px; justify-content: center;">
                    <button class="btn btn-cancel">إلغاء</button>
                    <button class="btn btn-danger confirm-delete"><i class="fas fa-trash"></i> حذف</button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        const closeModal = () => modal.remove();
        modal.querySelector('.close-modal').addEventListener('click', closeModal);
        modal.querySelector('.btn-cancel').addEventListener('click', closeModal);
        modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

        modal.querySelector('.confirm-delete').addEventListener('click', async () => {
            const deleteBtn = modal.querySelector('.confirm-delete');
            deleteBtn.disabled = true;
            deleteBtn.innerHTML = '<i class="fas fa-spinner fa-pulse"></i> جاري الحذف...';

            try {
                const result = await this.api.delete(`/library/${bookId}`);
                if (result) {
                    this.saveToArchive(book.bookName, 'حذف كتاب', '');

                    if (typeof showToast === 'function') {
                        showToast('✅ تم حذف الكتاب بنجاح', 'success');
                    }

                    closeModal();
                    await this.loadData();
                    this.updateBooks();
                    this.populateFilters();
                } else {
                    if (typeof showErrorMessage === 'function') {
                        showErrorMessage('❌ فشل حذف الكتاب');
                    }
                    deleteBtn.disabled = false;
                    deleteBtn.innerHTML = '<i class="fas fa-trash"></i> حذف';
                }
            } catch (error) {
                console.error('خطأ في حذف الكتاب:', error);
                if (typeof showErrorMessage === 'function') {
                    showErrorMessage('❌ حدث خطأ: ' + error.message);
                }
                deleteBtn.disabled = false;
                deleteBtn.innerHTML = '<i class="fas fa-trash"></i> حذف';
            }
        });
    }

    // ============================================================
    // 16. عرض سجل الأرشفة
    // ============================================================
    showArchiveModal() {
        if (this.archive.length === 0) {
            if (typeof showToast === 'function') {
                showToast('📭 لا توجد سجلات أرشفة', 'info');
            }
            return;
        }

        const rows = this.archive.map((r, i) => `
            <tr style="border-bottom: 1px solid #E2E8F0;">
                <td style="padding: 8px; text-align: center;">${i + 1}</td>
                <td style="padding: 8px;">${this.escapeHtml(r.bookName)}</td>
                <td style="padding: 8px;">${this.escapeHtml(r.date)}</td>
                <td style="padding: 8px;">
                    <span style="background: ${r.action.includes('إضافة') ? '#10B981' : r.action.includes('تعديل') ? '#2563EB' : r.action.includes('حذف') ? '#EF4444' : '#F59E0B'}; 
                                 color: white; padding: 2px 12px; border-radius: 20px; font-size: 12px;">
                        ${r.action}
                    </span>
                </td>
                <td style="padding: 8px;">${this.escapeHtml(r.performedBy)}</td>
                <td style="padding: 8px; font-size: 12px; color: #64748B;">${this.escapeHtml(r.details || '—')}</td>
            </tr>
        `).join('');

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-box" style="max-width: 800px;">
                <div class="modal-header">
                    <h3><i class="fas fa-archive"></i> سجل أرشفة المكتبة</h3>
                    <button class="close-modal"><i class="fas fa-times"></i></button>
                </div>
                <div class="modal-body" style="overflow-x: auto;">
                    <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
                        <thead>
                            <tr style="background: #F1F5F9;">
                                <th style="padding: 10px;">#</th>
                                <th style="padding: 10px;">اسم الكتاب</th>
                                <th style="padding: 10px;">التاريخ</th>
                                <th style="padding: 10px;">العملية</th>
                                <th style="padding: 10px;">بواسطة</th>
                                <th style="padding: 10px;">التفاصيل</th>
                            </tr>
                        </thead>
                        <tbody>${rows}</tbody>
                    </table>
                </div>
                <div class="modal-footer" style="display: flex; justify-content: center;">
                    <button class="btn btn-cancel">إغلاق</button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        modal.querySelector('.close-modal').addEventListener('click', () => modal.remove());
        modal.querySelector('.btn-cancel').addEventListener('click', () => modal.remove());
        modal.addEventListener('click', (e) => { if (e.target === modal) modal.remove(); });
    }

    // ============================================================
    // 17. دوال مساعدة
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

    showFormErrors(form, errors) {
        let errorContainer = form.querySelector('.form-errors');
        if (!errorContainer) {
            errorContainer = document.createElement('div');
            errorContainer.className = 'form-errors';
            form.prepend(errorContainer);
        }
        errorContainer.innerHTML = errors.map(e => `<div>${e}</div>`).join('');
        errorContainer.style.display = 'block';

        setTimeout(() => {
            errorContainer.style.display = 'none';
        }, 5000);
    }

    // ============================================================
    // 18. الرجوع إلى الصفحة السابقة
    // ============================================================
    goBack() {
        const container = document.getElementById('dynamicContent');
        container.innerHTML = `
            <div class="admin-permissions-container">
                <style>
                    .admin-permissions-container {
                        padding: 20px;
                        background: linear-gradient(145deg, #F0F4F8 0%, #E8EEF5 100%);
                        border-radius: 16px;
                        font-family: 'Segoe UI', Tahoma, 'Cairo', sans-serif;
                    }
                    
                    .admin-permissions-container h2 {
                        font-size: 1.2rem;
                        font-weight: 700;
                        color: #1E1E2D;
                        margin-bottom: 20px;
                        display: flex;
                        align-items: center;
                        gap: 10px;
                    }
                    
                    .admin-permissions-container h2 i {
                        color: #4A6FA5;
                    }
                    
                    .admin-cards-grid {
                        display: grid;
                        grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
                        gap: 20px;
                        margin-top: 20px;
                    }
                    
                    .admin-action-card {
                        background: white;
                        border-radius: 12px;
                        padding: 24px;
                        text-align: center;
                        cursor: pointer;
                        transition: all 0.25s ease;
                        box-shadow: 0 2px 12px rgba(74, 111, 165, 0.06);
                        border: 1px solid rgba(74, 111, 165, 0.06);
                    }
                    
                    .admin-action-card:hover {
                        transform: translateY(-4px);
                        box-shadow: 0 8px 24px rgba(74, 111, 165, 0.12);
                        border-color: #4A6FA5;
                    }
                    
                    .admin-action-card i {
                        font-size: 2.2rem;
                        color: #4A6FA5;
                        margin-bottom: 12px;
                    }
                    
                    .admin-action-card h3 {
                        font-size: 1rem;
                        color: #1E1E2D;
                        margin: 0 0 6px 0;
                    }
                    
                    .admin-action-card p {
                        font-size: 0.85rem;
                        color: #64748B;
                        margin: 0;
                    }
                    
                    @media (max-width: 768px) {
                        .admin-cards-grid { grid-template-columns: 1fr 1fr; }
                    }
                    
                    @media (max-width: 480px) {
                        .admin-cards-grid { grid-template-columns: 1fr; }
                    }
                    
                    @media (prefers-color-scheme: dark) {
                        .admin-permissions-container { background: linear-gradient(145deg, #142026 0%, #1A2A32 100%); }
                        .admin-permissions-container h2 { color: #E8EEF5; }
                        .admin-action-card { background: #1A2A32; border-color: rgba(255,255,255,0.04); }
                        .admin-action-card h3 { color: #E8EEF5; }
                        .admin-action-card p { color: #A8BCCE; }
                        .admin-action-card:hover { border-color: #E8C84A; }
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
                    <div class="admin-action-card" data-action="library">
                        <i class="fas fa-book"></i>
                        <h3>المكتبة الرقمية</h3>
                        <p>إدارة كتب المكتبة</p>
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
                } else if (action === 'library') {
                    if (typeof Library !== 'undefined') {
                        const library = new Library();
                        await library.show();
                    } else {
                        showToast('⚠️ المكتبة غير متاحة حالياً', 'warning');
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
    module.exports = Library;
}

if (typeof window !== 'undefined') {
    window.Library = Library;
    console.log('✅ Library class loaded successfully');
}