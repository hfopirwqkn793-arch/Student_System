/**
 * ============================================================
 * UserManagement - كلاس إدارة المستخدمين (منفصل)
 * ============================================================
 * هذا الكلاس يحتوي على جميع وظائف إدارة المستخدمين:
 * - عرض جدول المستخدمين
 * - إضافة مستخدم (صفحة كاملة)
 * - تعديل مستخدم
 * - تغيير كلمة المرور (بدون كلمة مرور سابقة)
 * - حذف مستخدم (فردي/جماعي)
 * - تفعيل/تعطيل
 * - إحصائيات متقدمة
 * - سجل الأرشفة
 * - بحث وتصفية
 * ============================================================
 */

class UserManagement {
    constructor() {
        this.api = new RealAPI();
        this.auth = new AuthManager();
        this.users = [];
        this.filteredUsers = [];
        this.searchTerm = '';
        this.typeFilter = 'all';
        this.statusFilter = 'all';
        this.selectedUsers = new Set();
        this.archive = this.loadArchive();
        this.userTypes = [
            { value: 'طالب', label: 'طالب', icon: 'fa-user-graduate' },
            { value: 'دكتور', label: 'دكتور', icon: 'fa-chalkboard-user' },
            { value: 'مدير', label: 'مدير', icon: 'fa-user-shield' }
        ];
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
            white: '#FFFFFF'
        };
    }

    loadArchive() {
        const saved = localStorage.getItem('users_archive');
        return saved ? JSON.parse(saved) : [];
    }

    saveToArchive(username, fullName, action, details = '') {
        const currentUser = this.auth.getCurrentUser();
        this.archive.unshift({
            id: Date.now(),
            username: username,
            fullName: fullName,
            date: new Date().toLocaleString('ar-EG'),
            action: action,
            details: details,
            performedBy: currentUser?.FullName || currentUser?.Username || 'المدير',
            timestamp: Date.now()
        });
        if (this.archive.length > 100) this.archive = this.archive.slice(0, 100);
        localStorage.setItem('users_archive', JSON.stringify(this.archive));
    }

    async loadData() {
        try {
            const usersFromDB = await this.api.get('/users');
            if (usersFromDB && usersFromDB.length > 0) {
                this.users = usersFromDB.map(u => ({
                    id: u.id || u.userId,
                    username: u.username || u.Username || '',
                    fullName: u.fullName || u.FullName || u.name || '',
                    userType: u.userType || u.UserType || 'طالب',
                    isActive: u.isActive === true || u.isActive === 1,
                    createdDate: u.createdDate || u.CreatedDate || new Date().toISOString().split('T')[0],
                    email: u.email || u.Email || '',
                    phone: u.phone || u.Phone || '',
                    studentId: u.studentId || u.StudentId || null,
                    level: u.level || u.Level || null,
                    specialization: u.specialization || u.Specialization || null
                }));
            } else {
                this.users = [];
            }
            this.filteredUsers = [...this.users];
            this.applyFilters();
        } catch (error) {
            console.error('Error loading users:', error);
            this.users = [];
            this.filteredUsers = [];
        }
    }

    applyFilters() {
        let filtered = [...this.users];
        if (this.typeFilter !== 'all') {
            filtered = filtered.filter(u => u.userType === this.typeFilter);
        }
        if (this.statusFilter !== 'all') {
            const isActive = this.statusFilter === 'active';
            filtered = filtered.filter(u => u.isActive === isActive);
        }
        if (this.searchTerm) {
            const term = this.searchTerm.toLowerCase();
            filtered = filtered.filter(u =>
                u.username?.toLowerCase().includes(term) ||
                u.fullName?.toLowerCase().includes(term) ||
                u.email?.toLowerCase().includes(term)
            );
        }
        this.filteredUsers = filtered;
    }

    renderTableRows() {
        if (this.filteredUsers.length === 0) {
            return `<tr><td colspan="6" style="text-align: center; padding: 50px; background: var(--um-bg-white); border-radius: 12px;">
                <i class="fas fa-database" style="font-size: 48px; color: var(--um-gray-400);"></i>
                <p style="color: var(--um-gray-500); margin-top: 10px;">لا توجد بيانات</p>
            </td></tr>`;
        }
        return this.filteredUsers.map((user, i) => `
            <tr style="border-bottom: 1px solid var(--um-border);">
                <td style="padding: 12px; text-align: center; width: 40px;">
                    <input type="checkbox" class="user-checkbox" data-id="${user.id}" ${this.selectedUsers.has(user.id) ? 'checked' : ''} 
                        style="width: 16px; height: 16px; cursor: pointer; accent-color: var(--um-primary-gold);">
                </td>
                <td style="padding: 12px; text-align: center; color: var(--um-gray-500);">${i + 1}</td>
                <td style="padding: 12px;">
                    <div style="display: flex; align-items: center; gap: 10px;">
                        <i class="fas ${this.getUserIcon(user.userType)}" style="width: 30px; color: var(--um-primary-gold);"></i>
                        <div>
                            <strong style="color: var(--um-gray-700);">${this.escapeHtml(user.username)}</strong>
                            <small style="display: block; color: var(--um-gray-500);">${this.escapeHtml(user.email || 'لا يوجد بريد')}</small>
                        </div>
                    </div>
                </td>
                <td style="padding: 12px; color: var(--um-gray-600);">${this.escapeHtml(user.fullName)}</td>
                <td style="padding: 12px; text-align: center; color: var(--um-gray-600);">
                    <span style="background: rgba(232, 200, 74, 0.10); color: var(--um-primary-gold); padding: 2px 12px; border-radius: 20px; font-size: 12px; border: 1px solid rgba(232, 200, 74, 0.10);">
                        ${user.userType}
                    </span>
                </td>
                <td style="padding: 12px; text-align: center;">
                    <span style="background: ${user.isActive ? 'var(--um-success-light)' : 'var(--um-danger-light)'}; 
                        color: ${user.isActive ? 'var(--um-success)' : 'var(--um-danger)'}; 
                        padding: 4px 10px; border-radius: 20px; font-size: 12px; font-weight: 500;">
                        ${user.isActive ? '✅ نشط' : '❌ غير نشط'}
                    </span>
                </td>
            </tr>
        `).join('');
    }

    updateTable() {
        const tbody = document.getElementById('usersTableBody');
        if (tbody) tbody.innerHTML = this.renderTableRows();
        this.updateSelectAllCheckbox();
    }

    updateSelectAllCheckbox() {
        const selectAll = document.getElementById('selectAllCheckbox');
        if (selectAll) {
            const allChecked = this.filteredUsers.length > 0 && this.filteredUsers.every(u => this.selectedUsers.has(u.id));
            selectAll.checked = allChecked;
        }
        const selectedCount = document.getElementById('selectedCount');
        if (selectedCount) {
            const count = this.selectedUsers.size;
            if (count > 0) {
                selectedCount.style.display = 'inline-flex';
                selectedCount.innerHTML = `<i class="fas fa-check-circle" style="color: var(--um-primary-gold);"></i> ${count} محدد`;
            } else {
                selectedCount.style.display = 'none';
            }
        }
    }

    handleSelectAll() {
        const selectAll = document.getElementById('selectAllCheckbox');
        if (selectAll && selectAll.checked) {
            this.filteredUsers.forEach(u => this.selectedUsers.add(u.id));
        } else {
            this.filteredUsers.forEach(u => this.selectedUsers.delete(u.id));
        }
        this.updateTable();
    }

    handleUserSelect(userId) {
        if (this.selectedUsers.has(userId)) this.selectedUsers.delete(userId);
        else this.selectedUsers.add(userId);
        this.updateSelectAllCheckbox();
    }

    getSelectedUsers() {
        return this.users.filter(u => this.selectedUsers.has(u.id));
    }

    clearSelection() {
        this.selectedUsers.clear();
        this.updateSelectAllCheckbox();
        this.updateTable();
    }

    getUserIcon(userType) {
        const icons = {
            'مدير': 'fa-user-shield',
            'دكتور': 'fa-chalkboard-user',
            'طالب': 'fa-user-graduate',
            'شؤون مالية': 'fa-coins',
            'إدارة شؤون طلاب': 'fa-building'
        };
        return icons[userType] || 'fa-user';
    }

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

    async refresh() {
        await this.loadData();
        this.clearSelection();
        this.updateTable();
    }

    // =========================================================
    // دوال التحقق من صحة البيانات
    // =========================================================
    validateUsername(value) {
        if (!value) return { valid: false, msg: '❌ اسم المستخدم مطلوب' };
        if (value.length < 3) return { valid: false, msg: '❌ اسم المستخدم يجب أن يكون 3 أحرف على الأقل' };
        if (value.length > 50) return { valid: false, msg: '❌ اسم المستخدم لا يزيد عن 50 حرف' };
        if (/[<>&"']/.test(value)) {
            return { valid: false, msg: '❌ اسم المستخدم يحتوي على أحرف غير مسموح بها' };
        }
        return { valid: true, msg: '' };
    }

    validateFullName(value) {
        if (!value) return { valid: false, msg: '❌ الاسم الكامل مطلوب' };
        if (value.length < 3) return { valid: false, msg: '❌ الاسم الكامل يجب أن يكون 3 أحرف على الأقل' };
        if (value.length > 100) return { valid: false, msg: '❌ الاسم الكامل لا يزيد عن 100 حرف' };
        if (!/^[\u0600-\u06FFa-zA-Z\s]+$/.test(value)) return { valid: false, msg: '❌ يسمح فقط بالحروف العربية والإنجليزية والمسافات' };
        return { valid: true, msg: '' };
    }

    validatePassword(value) {
        if (!value) return { valid: false, msg: '❌ كلمة المرور مطلوبة' };
        if (value.length < 3) return { valid: false, msg: '❌ كلمة المرور يجب أن تكون 3 أحرف على الأقل' };
        if (value.length > 100) return { valid: false, msg: '❌ كلمة المرور لا تزيد عن 100 حرف' };
        return { valid: true, msg: '' };
    }

    validatePasswordMatch(password, confirmPassword) {
        if (password !== confirmPassword) return { valid: false, msg: '❌ كلمة المرور وتأكيدها غير متطابقين' };
        return { valid: true, msg: '' };
    }

    // =========================================================
    // دوال الاتصال بالـ API للتحقق من وجود المستخدم
    // =========================================================
    async checkUsername(username) {
        if (!username || username.length < 3) return { exists: false, user: null };
        try {
            const result = await this.api.post('/users/check-username', { username });
            if (result && result.exists) {
                return { exists: true, user: result.user || null };
            }
            return { exists: false, user: null };
        } catch (error) {
            console.error('خطأ في التحقق من اسم المستخدم:', error);
            return { exists: false, user: null, error: error.message };
        }
    }

    // =========================================================
    // دالة عرض صفحة إضافة مستخدم (صفحة كاملة)
    // =========================================================
    showAddUserPage() {
        const html = `
            <div class="add-user-page">
                <div class="page-header">
                    <h2 style="color: var(--um-gray-700);"><i class="fas fa-user-plus" style="color: var(--um-primary-gold);"></i> إضافة مستخدم جديد</h2>
                    <button class="back-button" id="backToUserManagement"><i class="fas fa-arrow-right"></i> رجوع</button>
                </div>
                <form id="addUserForm">
                    <div class="form-group">
                        <label style="color: var(--um-gray-700);"><i class="fas fa-user" style="color: var(--um-primary-gold);"></i> اسم المستخدم <span style="color:var(--um-danger);">*</span></label>
                        <input type="text" id="addUsername" placeholder="أدخل اسم المستخدم" required>
                        <div class="error-msg" id="usernameError"></div>
                    </div>
                    <div class="form-group">
                        <label style="color: var(--um-gray-700);"><i class="fas fa-lock" style="color: var(--um-primary-gold);"></i> كلمة المرور <span style="color:var(--um-danger);">*</span></label>
                        <input type="password" id="addPassword" placeholder="أدخل كلمة المرور" required>
                        <div class="error-msg" id="passwordError"></div>
                    </div>
                    <div class="form-group">
                        <label style="color: var(--um-gray-700);"><i class="fas fa-lock" style="color: var(--um-primary-gold);"></i> تأكيد كلمة المرور <span style="color:var(--um-danger);">*</span></label>
                        <input type="password" id="addConfirmPassword" placeholder="أعد إدخال كلمة المرور" required>
                        <div class="error-msg" id="confirmPasswordError"></div>
                    </div>
                    <div class="form-group">
                        <label style="color: var(--um-gray-700);"><i class="fas fa-user-tag" style="color: var(--um-primary-gold);"></i> الاسم الكامل <span style="color:var(--um-danger);">*</span></label>
                        <input type="text" id="addFullName" placeholder="أدخل الاسم الكامل" required>
                        <div class="error-msg" id="fullNameError"></div>
                    </div>
                    <div class="form-group">
                        <label style="color: var(--um-gray-700);"><i class="fas fa-envelope" style="color: var(--um-primary-gold);"></i> البريد الإلكتروني</label>
                        <input type="email" id="addEmail" placeholder="البريد الإلكتروني (اختياري)">
                    </div>
                    <div class="form-group">
                        <label style="color: var(--um-gray-700);"><i class="fas fa-briefcase" style="color: var(--um-primary-gold);"></i> نوع المستخدم <span style="color:var(--um-danger);">*</span></label>
                        <select id="addUserType" required>
                            <option value="">اختر نوع المستخدم</option>
                            ${this.userTypes.map(t => `<option value="${t.value}">${t.label}</option>`).join('')}
                        </select>
                        <div class="error-msg" id="userTypeError"></div>
                    </div>
                    <div class="form-group checkbox-group">
                        <input type="checkbox" id="addIsActive" checked>
                        <label for="addIsActive" style="color: var(--um-gray-700);"><i class="fas fa-check-circle" style="color:var(--um-success);"></i> تفعيل الحساب مباشرة</label>
                    </div>
                    <div style="text-align: center; margin-top: 24px;">
                        <button type="submit" class="btn-save" id="submitAddUser" style="background: linear-gradient(135deg, var(--um-primary-light), var(--um-primary-soft)); color: white; padding: 12px 32px; border: none; border-radius: var(--um-radius-sm); cursor: pointer; font-weight: 600; transition: var(--um-transition);">
                            <i class="fas fa-save"></i> حفظ المستخدم
                        </button>
                    </div>
                </form>
            </div>
        `;
        document.getElementById('dynamicContent').innerHTML = html;

        document.getElementById('backToUserManagement').addEventListener('click', () => this.show());

        const usernameInput = document.getElementById('addUsername');
        const passwordInput = document.getElementById('addPassword');
        const confirmPasswordInput = document.getElementById('addConfirmPassword');
        const fullNameInput = document.getElementById('addFullName');
        const userTypeSelect = document.getElementById('addUserType');

        const usernameError = document.getElementById('usernameError');
        const passwordError = document.getElementById('passwordError');
        const confirmPasswordError = document.getElementById('confirmPasswordError');
        const fullNameError = document.getElementById('fullNameError');
        const userTypeError = document.getElementById('userTypeError');

        const showFieldError = (input, errorSpan, message) => {
            if (errorSpan) {
                errorSpan.textContent = message;
                errorSpan.classList.add('show');
            }
            if (input) {
                input.style.borderColor = '#B33A3A';
                input.style.background = '#FDE8E8';
            }
        };
        const hideFieldError = (input, errorSpan) => {
            if (errorSpan) errorSpan.classList.remove('show');
            if (input) {
                input.style.borderColor = '';
                input.style.background = '';
            }
        };

        usernameInput.addEventListener('blur', () => {
            const res = this.validateUsername(usernameInput.value);
            if (!res.valid) showFieldError(usernameInput, usernameError, res.msg);
            else hideFieldError(usernameInput, usernameError);
        });
        fullNameInput.addEventListener('blur', () => {
            const res = this.validateFullName(fullNameInput.value);
            if (!res.valid) showFieldError(fullNameInput, fullNameError, res.msg);
            else hideFieldError(fullNameInput, fullNameError);
        });
        passwordInput.addEventListener('blur', () => {
            const res = this.validatePassword(passwordInput.value);
            if (!res.valid) showFieldError(passwordInput, passwordError, res.msg);
            else hideFieldError(passwordInput, passwordError);
        });
        confirmPasswordInput.addEventListener('blur', () => {
            const res = this.validatePasswordMatch(passwordInput.value, confirmPasswordInput.value);
            if (!res.valid) showFieldError(confirmPasswordInput, confirmPasswordError, res.msg);
            else hideFieldError(confirmPasswordInput, confirmPasswordError);
        });
        userTypeSelect.addEventListener('change', () => {
            if (!userTypeSelect.value) showFieldError(userTypeSelect, userTypeError, '❌ الرجاء اختيار نوع المستخدم');
            else hideFieldError(userTypeSelect, userTypeError);
        });

        document.getElementById('addUserForm').addEventListener('submit', async (e) => {
            e.preventDefault();

            const username = usernameInput.value.trim();
            const password = passwordInput.value;
            const confirmPassword = confirmPasswordInput.value;
            const fullName = fullNameInput.value.trim();
            const email = document.getElementById('addEmail').value.trim();
            const userType = userTypeSelect.value;
            const isActive = document.getElementById('addIsActive').checked;

            const usernameFormat = this.validateUsername(username);
            const fullNameResult = this.validateFullName(fullName);
            const passwordResult = this.validatePassword(password);
            const passwordMatchResult = this.validatePasswordMatch(password, confirmPassword);
            const userTypeValid = userType !== '';

            let hasError = false;
            if (!usernameFormat.valid) {
                showFieldError(usernameInput, usernameError, usernameFormat.msg);
                hasError = true;
            }
            if (!fullNameResult.valid) {
                showFieldError(fullNameInput, fullNameError, fullNameResult.msg);
                hasError = true;
            }
            if (!passwordResult.valid) {
                showFieldError(passwordInput, passwordError, passwordResult.msg);
                hasError = true;
            }
            if (!passwordMatchResult.valid) {
                showFieldError(confirmPasswordInput, confirmPasswordError, passwordMatchResult.msg);
                hasError = true;
            }
            if (!userTypeValid) {
                showFieldError(userTypeSelect, userTypeError, '❌ الرجاء اختيار نوع المستخدم');
                hasError = true;
            }

            if (hasError) {
                showErrorMessage('❌ الرجاء تصحيح الأخطاء في النموذج', 'warning');
                return;
            }

            const submitBtn = document.getElementById('submitAddUser');
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fas fa-spinner fa-pulse"></i> جاري الحفظ...';

            try {
                const checkResult = await this.checkUsername(username);
                if (checkResult.exists) {
                    showFieldError(usernameInput, usernameError, '⚠️ اسم المستخدم موجود بالفعل');
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = '<i class="fas fa-save"></i> حفظ المستخدم';
                    return;
                }
                const newUser = await this.api.post('/users', {
                    username,
                    password,
                    fullName,
                    email,
                    userType,
                    isActive
                });
                if (newUser) {
                    this.saveToArchive(username, fullName, 'إضافة', '');
                    showToast('✅ تم إضافة المستخدم بنجاح', 'success');
                    await this.refresh();
                    this.show();
                } else {
                    showErrorMessage('❌ فشل إضافة المستخدم', 'error');
                }
            } catch (error) {
                console.error(error);
                showErrorMessage(error.message || 'حدث خطأ أثناء إضافة المستخدم', 'error');
            } finally {
                submitBtn.disabled = false;
                submitBtn.innerHTML = '<i class="fas fa-save"></i> حفظ المستخدم';
            }
        });
    }

    // =========================================================
    // دالة عرض صفحة تعديل المستخدم
    // =========================================================
    showEditUserPage() {
        const selected = this.getSelectedUsers();
        if (selected.length !== 1) {
            showErrorMessage('حدد مستخدم واحد للتعديل', 'warning');
            return;
        }
        const user = selected[0];
        const html = `
            <div class="edit-user-page">
                <div class="page-header">
                    <h2 style="color: var(--um-gray-700);"><i class="fas fa-user-cog" style="color: var(--um-primary-gold);"></i> تعديل المستخدم</h2>
                    <button class="back-button" id="backToUserManagement"><i class="fas fa-arrow-right"></i> رجوع</button>
                </div>
                <div class="current-data">
                    <h3 style="color: var(--um-gray-700); border-bottom: 2px solid var(--um-primary-gold);"><i class="fas fa-id-card"></i> البيانات الحالية</h3>
                    <div class="data-grid">
                        <div class="data-item"><strong style="color: var(--um-gray-700);">اسم المستخدم:</strong> <span style="color: var(--um-gray-600);">${this.escapeHtml(user.username)}</span></div>
                        <div class="data-item"><strong style="color: var(--um-gray-700);">الاسم الكامل:</strong> <span style="color: var(--um-gray-600);">${this.escapeHtml(user.fullName)}</span></div>
                        <div class="data-item"><strong style="color: var(--um-gray-700);">النوع:</strong> <span style="color: var(--um-gray-600);">${user.userType}</span></div>
                        <div class="data-item"><strong style="color: var(--um-gray-700);">الحالة:</strong> <span class="${user.isActive ? 'status-active' : 'status-inactive'}">${user.isActive ? '✅ نشط' : '❌ غير نشط'}</span></div>
                        <div class="data-item"><strong style="color: var(--um-gray-700);">تاريخ التسجيل:</strong> <span style="color: var(--um-gray-600);">${user.createdDate || '—'}</span></div>
                    </div>
                </div>
                <div class="actions-container">
                    <button class="btn-edit-data" id="editDataBtn"><i class="fas fa-user-edit"></i> تعديل البيانات</button>
                    <button class="btn-change-password" id="changePasswordBtn"><i class="fas fa-key"></i> تغيير كلمة المرور</button>
                </div>
            </div>
        `;
        document.getElementById('dynamicContent').innerHTML = html;

        document.getElementById('backToUserManagement').addEventListener('click', () => this.show());
        document.getElementById('editDataBtn').addEventListener('click', () => this.showEditDataModal(user));
        document.getElementById('changePasswordBtn').addEventListener('click', () => this.showChangePasswordModal(user));
    }

    // =========================================================
    // نافذة تعديل البيانات
    // =========================================================
    showEditDataModal(user) {
        const overlay = document.createElement('div');
        overlay.className = 'modal-overlay';
        overlay.innerHTML = `
            <div class="modal-box" style="max-width: 500px;">
                <div class="modal-header" style="background: linear-gradient(135deg, var(--um-primary-light), var(--um-primary-soft));">
                    <h3 style="color: white;"><i class="fas fa-user-edit" style="color: var(--um-primary-gold);"></i> تعديل بيانات المستخدم</h3>
                    <button class="close-modal" style="background: rgba(255,255,255,0.15); border: none; color: white; font-size: 20px; cursor: pointer; width: 32px; height: 32px; border-radius: 50%;"><i class="fas fa-times"></i></button>
                </div>
                <div class="modal-body">
                    <form id="editDataForm">
                        <div class="form-group">
                            <label style="color: var(--um-gray-700);">اسم المستخدم الجديد</label>
                            <input type="text" id="editNewUsername" class="form-input" value="${this.escapeHtml(user.username)}" required>
                            <div class="error-msg" id="editUsernameError"></div>
                        </div>
                        <div class="form-group">
                            <label style="color: var(--um-gray-700);">الاسم الكامل الجديد</label>
                            <input type="text" id="editNewFullName" class="form-input" value="${this.escapeHtml(user.fullName)}" required>
                            <div class="error-msg" id="editFullNameError"></div>
                        </div>
                        <div class="form-group">
                            <label style="color: var(--um-gray-700);">نوع المستخدم الجديد</label>
                            <select id="editNewUserType" class="form-input">
                                ${this.userTypes.map(t => `<option value="${t.value}" ${t.value === user.userType ? 'selected' : ''}>${t.label}</option>`).join('')}
                            </select>
                            <div class="error-msg" id="editUserTypeError"></div>
                        </div>
                        <div class="form-group checkbox-group">
                            <input type="checkbox" id="editNewIsActive" ${user.isActive ? 'checked' : ''}>
                            <label for="editNewIsActive" style="color: var(--um-gray-700);"><i class="fas fa-check-circle" style="color:var(--um-success);"></i> تفعيل الحساب</label>
                        </div>
                        <div class="modal-actions" style="display: flex; gap: 10px; margin-top: 20px;">
                            <button type="submit" class="btn btn-primary" style="background: linear-gradient(135deg, var(--um-primary-light), var(--um-primary-soft)); color: white; padding: 8px 20px; border: none; border-radius: var(--um-radius-sm); cursor: pointer; font-weight: 600; transition: var(--um-transition);"><i class="fas fa-save"></i> حفظ التعديلات</button>
                            <button type="button" class="btn btn-cancel" style="background: var(--um-gray-200); color: var(--um-gray-700); padding: 8px 20px; border: none; border-radius: var(--um-radius-sm); cursor: pointer; font-weight: 600; transition: var(--um-transition);">إلغاء</button>
                        </div>
                    </form>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);

        const closeModal = () => overlay.remove();
        overlay.querySelector('.close-modal').addEventListener('click', closeModal);
        overlay.querySelector('.btn-cancel').addEventListener('click', closeModal);
        overlay.addEventListener('click', (e) => { if (e.target === overlay) closeModal(); });

        const form = overlay.querySelector('#editDataForm');
        form.onsubmit = async (e) => {
            e.preventDefault();
            const newUsername = document.getElementById('editNewUsername').value.trim();
            const newFullName = document.getElementById('editNewFullName').value.trim();
            const newUserType = document.getElementById('editNewUserType').value;
            const newIsActive = document.getElementById('editNewIsActive').checked;

            const usernameValid = this.validateUsername(newUsername);
            if (!usernameValid.valid) {
                document.getElementById('editUsernameError').textContent = usernameValid.msg;
                document.getElementById('editUsernameError').style.display = 'block';
                return;
            }
            const fullNameValid = this.validateFullName(newFullName);
            if (!fullNameValid.valid) {
                document.getElementById('editFullNameError').textContent = fullNameValid.msg;
                document.getElementById('editFullNameError').style.display = 'block';
                return;
            }
            if (!newUserType) {
                document.getElementById('editUserTypeError').textContent = '❌ الرجاء اختيار نوع المستخدم';
                document.getElementById('editUserTypeError').style.display = 'block';
                return;
            }

            try {
                const result = await this.api.put(`/users/${user.id}/data`, {
                    username: newUsername,
                    fullName: newFullName,
                    userType: newUserType,
                    isActive: newIsActive
                });
                if (result) {
                    this.saveToArchive(newUsername, newFullName, 'تعديل', 'تحديث البيانات');
                    showToast('✅ تم تعديل بيانات المستخدم بنجاح', 'success');
                    closeModal();
                    await this.refresh();
                    this.show();
                } else {
                    showErrorMessage('❌ فشل تعديل البيانات', 'error');
                }
            } catch (err) {
                console.error(err);
                showErrorMessage('❌ حدث خطأ أثناء التعديل', 'error');
            }
        };
    }

    // =========================================================
    // نافذة تغيير كلمة المرور (بدون كلمة مرور سابقة)
    // =========================================================
    showChangePasswordModal(user) {
        const overlay = document.createElement('div');
        overlay.className = 'modal-overlay';
        overlay.innerHTML = `
            <div class="modal-box" style="max-width: 500px;">
                <div class="modal-header" style="background: linear-gradient(135deg, var(--um-primary-light), var(--um-primary-soft));">
                    <h3 style="color: white;"><i class="fas fa-key" style="color: var(--um-primary-gold);"></i> تغيير كلمة المرور</h3>
                    <button class="close-modal" style="background: rgba(255,255,255,0.15); border: none; color: white; font-size: 20px; cursor: pointer; width: 32px; height: 32px; border-radius: 50%;"><i class="fas fa-times"></i></button>
                </div>
                <div class="modal-body">
                    <form id="changePasswordForm">
                        <div class="form-group">
                            <label style="color: var(--um-gray-700);">اسم المستخدم</label>
                            <input type="text" class="form-input" value="${this.escapeHtml(user.username)}" readonly style="background:var(--um-gray-50); color: var(--um-gray-600);">
                        </div>
                        <div class="form-group">
                            <label style="color: var(--um-gray-700);">كلمة المرور الجديدة</label>
                            <input type="password" id="changeNewPassword" class="form-input" placeholder="أدخل كلمة المرور الجديدة" required>
                            <div class="error-msg" id="changeNewPasswordError"></div>
                        </div>
                        <div class="form-group">
                            <label style="color: var(--um-gray-700);">تأكيد كلمة المرور الجديدة</label>
                            <input type="password" id="changeConfirmPassword" class="form-input" placeholder="أعد إدخال كلمة المرور الجديدة" required>
                            <div class="error-msg" id="changeConfirmPasswordError"></div>
                        </div>
                        <div class="modal-actions" style="display: flex; gap: 10px; margin-top: 20px;">
                            <button type="submit" class="btn btn-primary" style="background: linear-gradient(135deg, var(--um-primary-light), var(--um-primary-soft)); color: white; padding: 8px 20px; border: none; border-radius: var(--um-radius-sm); cursor: pointer; font-weight: 600; transition: var(--um-transition);"><i class="fas fa-save"></i> تغيير كلمة المرور</button>
                            <button type="button" class="btn btn-cancel" style="background: var(--um-gray-200); color: var(--um-gray-700); padding: 8px 20px; border: none; border-radius: var(--um-radius-sm); cursor: pointer; font-weight: 600; transition: var(--um-transition);">إلغاء</button>
                        </div>
                    </form>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);

        const closeModal = () => overlay.remove();
        overlay.querySelector('.close-modal').addEventListener('click', closeModal);
        overlay.querySelector('.btn-cancel').addEventListener('click', closeModal);
        overlay.addEventListener('click', (e) => { if (e.target === overlay) closeModal(); });

        const form = overlay.querySelector('#changePasswordForm');
        form.onsubmit = async (e) => {
            e.preventDefault();
            const newPassword = document.getElementById('changeNewPassword').value;
            const confirmPassword = document.getElementById('changeConfirmPassword').value;

            if (newPassword.length < 6) {
                document.getElementById('changeNewPasswordError').textContent = '❌ كلمة المرور يجب أن تكون 6 أحرف على الأقل';
                document.getElementById('changeNewPasswordError').style.display = 'block';
                return;
            }
            if (newPassword !== confirmPassword) {
                document.getElementById('changeConfirmPasswordError').textContent = '❌ كلمة المرور وتأكيدها غير متطابقين';
                document.getElementById('changeConfirmPasswordError').style.display = 'block';
                return;
            }

            try {
                const result = await this.api.post('/auth/admin-change-password', {
                    userId: user.id,
                    newPassword: newPassword
                });
                if (result && result.success) {
                    this.saveToArchive(user.username, user.fullName, 'تغيير كلمة المرور', '');
                    showToast('✅ تم تغيير كلمة المرور بنجاح', 'success');
                    closeModal();
                } else {
                    showErrorMessage('❌ فشل تغيير كلمة المرور', 'error');
                }
            } catch (err) {
                console.error(err);
                showErrorMessage('❌ حدث خطأ أثناء تغيير كلمة المرور', 'error');
            }
        };
    }

    // =========================================================
    // دوال الحذف
    // =========================================================
    showDeleteUser() {
        const selected = this.getSelectedUsers();
        if (selected.length === 0) {
            showErrorMessage('حدد مستخدم واحد على الأقل للحذف', 'warning');
            return;
        }

        if (selected.length > 1) {
            this.bulkDeleteUsers(selected);
            return;
        }

        const user = selected[0];
        const isStudent = user.userType === 'طالب';
        const studentInfo = isStudent ? `
            <div class="user-info-card" style="background: var(--um-bg-soft); border-radius: var(--um-radius); padding: 15px; margin: 10px 0; border: 1px solid var(--um-border);">
                <div class="info-row" style="display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid var(--um-gray-200);">
                    <span class="info-label" style="font-weight: 600; color: var(--um-gray-700);">المستوى:</span>
                    <span class="info-value" style="color: var(--um-gray-600);">${this.escapeHtml(user.level || '—')}</span>
                </div>
                <div class="info-row" style="display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid var(--um-gray-200);">
                    <span class="info-label" style="font-weight: 600; color: var(--um-gray-700);">التخصص:</span>
                    <span class="info-value" style="color: var(--um-gray-600);">${this.escapeHtml(user.specialization || '—')}</span>
                </div>
                ${user.studentId ? `<div class="info-row" style="display: flex; justify-content: space-between; padding: 6px 0;">
                    <span class="info-label" style="font-weight: 600; color: var(--um-gray-700);">معرف الطالب:</span>
                    <span class="info-value" style="color: var(--um-gray-600);">${this.escapeHtml(user.studentId)}</span>
                </div>` : ''}
            </div>
        ` : '';

        const modal = this.createModal('تأكيد حذف المستخدم', `
            <p style="font-size: 14px; color: var(--um-gray-600);">هل أنت متأكد من حذف المستخدم التالي؟</p>
            <div style="margin: 10px 0;">
                <div style="background: var(--um-gray-50); padding: 12px; border-radius: var(--um-radius-sm); text-align: center; border: 1px solid var(--um-border);">
                    <strong style="font-size: 16px; color: var(--um-gray-700);">${this.escapeHtml(user.fullName)}</strong>
                    <div style="font-size: 13px; color: var(--um-gray-500);">@${this.escapeHtml(user.username)}</div>
                    <div style="margin-top: 4px;">
                        <span style="background: rgba(232, 200, 74, 0.10); color: var(--um-primary-gold); padding: 2px 12px; border-radius: 20px; font-size: 12px; border: 1px solid rgba(232, 200, 74, 0.10);">${user.userType}</span>
                    </div>
                </div>
            </div>
            ${studentInfo}
            <div class="delete-warning" style="background: var(--um-danger-light); border: 1px solid var(--um-danger); border-radius: var(--um-radius-sm); padding: 12px; margin: 10px 0; color: var(--um-danger); font-weight: 500;">
                <i class="fas fa-exclamation-triangle"></i> هذا الإجراء لا يمكن التراجع عنه!
            </div>
        `, async () => {
            try {
                await this.api.delete(`/users/${user.id}`);
                this.saveToArchive(user.username, user.fullName, 'حذف نهائي', '');
                showToast('✅ تم حذف المستخدم بنجاح', 'success');
                await this.refresh();
                this.show();
                this.closeModal(modal);
            } catch (e) {
                showErrorMessage('❌ فشل حذف المستخدم', 'error');
            }
        }, 'حذف', 'btn-danger btn-delete-single');

        const confirmBtn = modal.querySelector('.confirm-action');
        if (confirmBtn) {
            confirmBtn.innerHTML = '<i class="fas fa-trash-alt"></i> حذف المستخدم';
            confirmBtn.style.background = 'var(--um-danger)';
            confirmBtn.style.color = 'white';
            confirmBtn.style.border = 'none';
            confirmBtn.style.padding = '8px 20px';
            confirmBtn.style.borderRadius = 'var(--um-radius-sm)';
            confirmBtn.style.cursor = 'pointer';
            confirmBtn.style.fontWeight = '600';
            confirmBtn.style.transition = 'var(--um-transition)';
        }

        document.body.appendChild(modal);
    }

    async bulkDeleteUsers(users) {
        try {
            const names = users.map(u => u.username).join('، ');
            for (const user of users) {
                await this.api.delete(`/users/${user.id}`);
                this.saveToArchive(user.username, user.fullName, 'حذف نهائي (دفعة)', '');
            }
            showToast(`✅ تم حذف ${users.length} مستخدمين بنجاح`, 'success');
            await this.refresh();
            this.show();
        } catch (e) {
            showErrorMessage('❌ فشل حذف بعض المستخدمين', 'error');
        }
    }

    // =========================================================
    // دوال التفعيل والتعطيل المباشر
    // =========================================================
    async toggleUserStatus(activate = true) {
        const selected = this.getSelectedUsers();
        if (selected.length === 0) {
            showErrorMessage('حدد مستخدم واحد على الأقل', 'warning');
            return;
        }

        const action = activate ? 'تفعيل' : 'تعطيل';
        try {
            for (const user of selected) {
                if ((activate && user.isActive) || (!activate && !user.isActive)) {
                    continue;
                }
                await this.api.put(`/users/${user.id}/status`, { isActive: activate });
                this.saveToArchive(user.username, user.fullName, action, '');
            }
            showToast(`✅ تم ${action} المستخدمين بنجاح`, 'success');
            await this.refresh();
            this.show();
        } catch (e) {
            showErrorMessage(`❌ فشل ${action} المستخدمين`, 'error');
        }
    }

    // =========================================================
    // دوال مساعدة للنوافذ المنبثقة
    // =========================================================
    createModal(title, bodyHTML, onConfirm, confirmText = 'حفظ', confirmClass = 'btn-primary') {
        const overlay = document.createElement('div');
        overlay.className = 'modal-overlay';
        overlay.innerHTML = `
            <div class="modal-box" style="background: var(--um-bg-white); border-radius: var(--um-radius-lg); border: 1px solid rgba(74,111,165,0.04);">
                <div class="modal-header" style="background: linear-gradient(135deg, var(--um-primary-light), var(--um-primary-soft)); border-radius: var(--um-radius-lg) var(--um-radius-lg) 0 0; padding: 15px 20px; display: flex; justify-content: space-between; align-items: center; border-bottom: 3px solid var(--um-primary-gold);">
                    <h3 style="color: white; margin: 0; font-size: 1.1rem;">${title}</h3>
                    <button class="close-modal" style="background: rgba(255,255,255,0.15); border: none; color: white; font-size: 20px; cursor: pointer; width: 32px; height: 32px; border-radius: 50%;"><i class="fas fa-times"></i></button>
                </div>
                <div class="modal-body" style="padding: 20px;">${bodyHTML}</div>
                <div class="modal-footer" style="padding: 15px 20px; border-top: 1px solid var(--um-border); display: flex; justify-content: flex-end; gap: 10px;">
                    <button class="btn btn-cancel" style="background: var(--um-gray-200); color: var(--um-gray-700); padding: 8px 20px; border: none; border-radius: var(--um-radius-sm); cursor: pointer; font-weight: 600; transition: var(--um-transition);">إلغاء</button>
                    <button class="btn ${confirmClass} confirm-action" style="background: linear-gradient(135deg, var(--um-primary-light), var(--um-primary-soft)); color: white; padding: 8px 20px; border: none; border-radius: var(--um-radius-sm); cursor: pointer; font-weight: 600; transition: var(--um-transition);">${confirmText}</button>
                </div>
            </div>
        `;
        overlay.querySelector('.close-modal').addEventListener('click', () => this.closeModal(overlay));
        overlay.querySelector('.btn-cancel').addEventListener('click', () => this.closeModal(overlay));
        overlay.addEventListener('click', (e) => { if (e.target === overlay) this.closeModal(overlay); });
        overlay.querySelector('.confirm-action').addEventListener('click', onConfirm);
        return overlay;
    }

    closeModal(modal) {
        if (modal && modal.parentNode) modal.remove();
    }

    // =========================================================
    // عرض الإحصائيات والأرشفة
    // =========================================================
    showStatistics() {
        const total = this.users.length;
        const active = this.users.filter(u => u.isActive).length;
        const inactive = total - active;
        const now = new Date();
        const weekAgo = new Date(now.setDate(now.getDate() - 7));
        const newUsers = this.users.filter(u => new Date(u.createdDate) > weekAgo);
        const addedUsers = this.archive.filter(a => a.action === 'إضافة');
        const deletedUsers = this.archive.filter(a => a.action === 'حذف' || a.action === 'حذف نهائي');
        const activatedUsers = this.archive.filter(a => a.action === 'تفعيل');
        const deactivatedUsers = this.archive.filter(a => a.action === 'تعطيل');
        const modifiedUsers = this.archive.filter(a => a.action === 'تعديل');

        const typeStats = {};
        this.userTypes.forEach(t => { typeStats[t.value] = this.users.filter(u => u.userType === t.value); });

        const statsHTML = `
            <div style="background: var(--um-bg-white); border-radius: var(--um-radius-lg); padding: 20px; margin-bottom: 20px; border: 1px solid rgba(74,111,165,0.04);">
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 15px;">
                    ${[
                ['إجمالي المستخدمين', total, 'fa-users', this.colors.gold],
                ['النشطاء', active, 'fa-user-check', this.colors.success],
                ['غير النشطين', inactive, 'fa-user-slash', this.colors.danger],
                ['الجدد (7 أيام)', newUsers.length, 'fa-user-plus', '#4A6FA5'],
                ['تمت إضافتهم', addedUsers.length, 'fa-plus-circle', this.colors.success],
                ['تم حذفهم', deletedUsers.length, 'fa-trash-alt', this.colors.danger],
                ['تم تفعيلهم', activatedUsers.length, 'fa-check-circle', this.colors.success],
                ['تم تعطيلهم', deactivatedUsers.length, 'fa-ban', this.colors.warning],
                ['تم تعديلهم', modifiedUsers.length, 'fa-edit', '#4A6FA5']
            ].map(([label, value, icon, color]) => `
                        <div style="background: var(--um-gray-50); border-radius: var(--um-radius); padding: 15px; text-align: center; border-bottom: 3px solid ${color};">
                            <i class="fas ${icon}" style="color: ${color}; font-size: 24px;"></i>
                            <h4 style="margin: 8px 0 2px; font-size: 22px; color: var(--um-gray-700);">${value}</h4>
                            <p style="margin: 0; font-size: 12px; color: var(--um-gray-500);">${label}</p>
                        </div>
                    `).join('')}
                </div>
            </div>
            <div style="background: var(--um-bg-white); border-radius: var(--um-radius-lg); padding: 20px; border: 1px solid rgba(74,111,165,0.04);">
                <h4 style="margin-top: 0; color: var(--um-gray-700);">توزيع حسب النوع</h4>
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(100px, 1fr)); gap: 10px;">
                    ${Object.entries(typeStats).map(([type, users]) => `
                        <div style="background: var(--um-gray-50); border-radius: var(--um-radius); padding: 10px; text-align: center; border-bottom: 2px solid var(--um-primary-gold);">
                            <i class="fas ${this.getUserIcon(type)}" style="color: var(--um-primary-gold); font-size: 20px;"></i>
                            <div style="font-size: 18px; font-weight: bold; color: var(--um-gray-700);">${users.length}</div>
                            <div style="font-size: 11px; color: var(--um-gray-500);">${type}</div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-box" style="max-width: 700px; background: var(--um-bg-white); border-radius: var(--um-radius-lg); border: 1px solid rgba(74,111,165,0.04);">
                <div class="modal-header" style="background: linear-gradient(135deg, var(--um-primary-light), var(--um-primary-soft)); border-radius: var(--um-radius-lg) var(--um-radius-lg) 0 0; padding: 15px 20px; display: flex; justify-content: space-between; align-items: center; border-bottom: 3px solid var(--um-primary-gold);">
                    <h3 style="color: white; margin: 0; font-size: 1.1rem;"><i class="fas fa-chart-pie" style="color: var(--um-primary-gold);"></i> الإحصائيات المتقدمة</h3>
                    <button class="close-modal" style="background: rgba(255,255,255,0.15); border: none; color: white; font-size: 20px; cursor: pointer; width: 32px; height: 32px; border-radius: 50%;"><i class="fas fa-times"></i></button>
                </div>
                <div class="modal-body" style="padding: 20px;">${statsHTML}</div>
                <div class="modal-footer" style="padding: 15px 20px; border-top: 1px solid var(--um-border); display: flex; justify-content: flex-end; gap: 10px;">
                    <button class="btn btn-cancel" style="background: var(--um-gray-200); color: var(--um-gray-700); padding: 8px 20px; border: none; border-radius: var(--um-radius-sm); cursor: pointer; font-weight: 600; transition: var(--um-transition);">إغلاق</button>
                </div>
            </div>
        `;
        modal.querySelector('.close-modal').addEventListener('click', () => modal.remove());
        modal.querySelector('.btn-cancel').addEventListener('click', () => modal.remove());
        modal.addEventListener('click', (e) => { if (e.target === modal) modal.remove(); });
        document.body.appendChild(modal);
    }

    showArchiveModal() {
        if (this.archive.length === 0) {
            showToast('لا توجد سجلات أرشفة', 'info');
            return;
        }
        const rows = this.archive.map((r, i) => `
            <tr style="border-bottom: 1px solid var(--um-border);">
                <td style="padding: 8px; text-align: center; color: var(--um-gray-500);">${i + 1}</td>
                <td style="padding: 8px; color: var(--um-gray-600);">${this.escapeHtml(r.username)}</td>
                <td style="padding: 8px; color: var(--um-gray-600);">${this.escapeHtml(r.fullName)}</td>
                <td style="padding: 8px; color: var(--um-gray-500);">${this.escapeHtml(r.date)}</td>
                <td style="padding: 8px;">
                    <span style="background: ${r.action === 'إضافة' ? this.colors.success : r.action === 'تعديل' ? '#4A6FA5' : r.action === 'حذف' || r.action === 'حذف نهائي' ? this.colors.danger : r.action === 'تفعيل' ? this.colors.success : this.colors.warning}; 
                        color: white; padding: 2px 10px; border-radius: 20px; font-size: 12px;">
                        ${r.action}
                    </span>
                </td>
                <td style="padding: 8px; color: var(--um-gray-500);">${this.escapeHtml(r.performedBy)}</td>
                ${r.details ? `<td style="padding: 8px; font-size: 11px; color: var(--um-gray-500);">${this.escapeHtml(r.details)}</td>` : ''}
            </tr>
        `).join('');

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-box" style="max-width: 800px; background: var(--um-bg-white); border-radius: var(--um-radius-lg); border: 1px solid rgba(74,111,165,0.04);">
                <div class="modal-header" style="background: linear-gradient(135deg, var(--um-primary-light), var(--um-primary-soft)); border-radius: var(--um-radius-lg) var(--um-radius-lg) 0 0; padding: 15px 20px; display: flex; justify-content: space-between; align-items: center; border-bottom: 3px solid var(--um-primary-gold);">
                    <h3 style="color: white; margin: 0; font-size: 1.1rem;"><i class="fas fa-archive" style="color: var(--um-primary-gold);"></i> سجل الأرشفة</h3>
                    <button class="close-modal" style="background: rgba(255,255,255,0.15); border: none; color: white; font-size: 20px; cursor: pointer; width: 32px; height: 32px; border-radius: 50%;"><i class="fas fa-times"></i></button>
                </div>
                <div class="modal-body" style="padding: 20px; overflow-x: auto;">
                    <table style="width:100%; border-collapse:collapse; font-size:13px;">
                        <thead>
                            <tr style="background: var(--um-gray-50);">
                                <th style="padding: 10px; text-align: center; color: var(--um-gray-700); font-weight: 600;">#</th>
                                <th style="padding: 10px; text-align: center; color: var(--um-gray-700); font-weight: 600;">اسم المستخدم</th>
                                <th style="padding: 10px; text-align: center; color: var(--um-gray-700); font-weight: 600;">الاسم الكامل</th>
                                <th style="padding: 10px; text-align: center; color: var(--um-gray-700); font-weight: 600;">التاريخ</th>
                                <th style="padding: 10px; text-align: center; color: var(--um-gray-700); font-weight: 600;">العملية</th>
                                <th style="padding: 10px; text-align: center; color: var(--um-gray-700); font-weight: 600;">بواسطة</th>
                                <th style="padding: 10px; text-align: center; color: var(--um-gray-700); font-weight: 600;">التفاصيل</th>
                            </tr>
                        </thead>
                        <tbody>${rows}</tbody>
                    </table>
                </div>
                <div class="modal-footer" style="padding: 15px 20px; border-top: 1px solid var(--um-border); display: flex; justify-content: flex-end; gap: 10px;">
                    <button class="btn btn-cancel" style="background: var(--um-gray-200); color: var(--um-gray-700); padding: 8px 20px; border: none; border-radius: var(--um-radius-sm); cursor: pointer; font-weight: 600; transition: var(--um-transition);">إغلاق</button>
                </div>
            </div>
        `;
        modal.querySelector('.close-modal').addEventListener('click', () => modal.remove());
        modal.querySelector('.btn-cancel').addEventListener('click', () => modal.remove());
        modal.addEventListener('click', (e) => { if (e.target === modal) modal.remove(); });
        document.body.appendChild(modal);
    }

    // =========================================================
    // العرض الرئيسي
    // =========================================================
    async show() {
        await this.loadData();
        const html = this.render();
        document.getElementById('dynamicContent').innerHTML = html;
        this.attachEvents();
    }

    render() {
        this.applyFilters();
        return `
            <div class="user-management-page">
                <div class="page-header">
                    <h2 class="page-title"><i class="fas fa-users-cog"></i> إدارة المستخدمين</h2>
                    <p style="color: var(--um-gray-500); margin: 0; font-size: 0.9rem;">إدارة حسابات المستخدمين والصلاحيات</p>
                </div>
                <div class="top-bar-wrapper" style="background: var(--um-bg-white); border-radius: var(--um-radius); padding: 10px 20px; margin-bottom: 20px; border: 1px solid rgba(74,111,165,0.04); display: flex; flex-wrap: wrap; gap: 15px; align-items: center; box-shadow: var(--um-shadow-sm);">
                    <div class="filters-group" style="display: flex; flex-wrap: wrap; gap: 12px; align-items: center; flex: 3;">
                        <div class="search-input-wrapper" style="position: relative; display: flex; align-items: center; flex: 2; min-width: 250px;">
                            <i class="fas fa-search" style="position: absolute; right: 12px; color: var(--um-gray-400); z-index: 1; font-size: 13px; pointer-events: none;"></i>
                            <input type="text" id="userSearch" placeholder="بحث باسم المستخدم أو البريد الإلكتروني..." 
                                style="width: 100%; padding: 8px 35px 8px 35px; border: 2px solid var(--um-border); border-radius: var(--um-radius); font-size: 13px; transition: var(--um-transition); background: var(--um-bg-white); color: var(--um-gray-700);">
                            <i class="fas fa-spinner fa-pulse loading-icon" id="searchLoadingIcon" style="position: absolute; left: 12px; display: none; color: var(--um-primary-gold); font-size: 13px;"></i>
                        </div>
                        <select id="userTypeFilter" style="padding: 8px 12px; border-radius: var(--um-radius); border: 2px solid var(--um-border); background: var(--um-bg-white); cursor: pointer; font-size: 13px; font-family: inherit; transition: var(--um-transition); min-width: 120px; color: var(--um-gray-700);">
                            <option value="all">📊 جميع الأنواع</option>
                            ${this.userTypes.map(t => `<option value="${t.value}">${t.label}</option>`).join('')}
                        </select>
                        <select id="userStatusFilter" style="padding: 8px 12px; border-radius: var(--um-radius); border: 2px solid var(--um-border); background: var(--um-bg-white); cursor: pointer; font-size: 13px; font-family: inherit; transition: var(--um-transition); min-width: 120px; color: var(--um-gray-700);">
                            <option value="all">🔄 جميع الحالات</option>
                            <option value="active">✅ نشط</option>
                            <option value="inactive">⭕ غير نشط</option>
                        </select>
                    </div>
                    <div class="actions-group" style="display: flex; flex-wrap: wrap; gap: 10px; align-items: center;">
                        <button id="showStatsBtn" class="top-bar-btn" style="padding: 8px 18px; border: 2px solid var(--um-border); border-radius: var(--um-radius); cursor: pointer; font-weight: 500; transition: var(--um-transition); display: inline-flex; align-items: center; gap: 6px; font-size: 13px; background: var(--um-bg-white); color: var(--um-gray-700);">
                            <i class="fas fa-chart-pie" style="color: var(--um-primary-gold);"></i> الإحصائيات
                        </button>
                        <button id="showArchiveBtn" class="top-bar-btn" style="padding: 8px 18px; border: 2px solid var(--um-border); border-radius: var(--um-radius); cursor: pointer; font-weight: 500; transition: var(--um-transition); display: inline-flex; align-items: center; gap: 6px; font-size: 13px; background: var(--um-bg-white); color: var(--um-gray-700);">
                            <i class="fas fa-archive" style="color: var(--um-primary-gold);"></i> سجل الأرشفة
                        </button>
                        <button id="backToAdminBtn" class="top-bar-btn" style="padding: 8px 18px; border: 2px solid var(--um-border); border-radius: var(--um-radius); cursor: pointer; font-weight: 500; transition: var(--um-transition); display: inline-flex; align-items: center; gap: 6px; font-size: 13px; background: var(--um-bg-white); color: var(--um-gray-700);">
                            <i class="fas fa-arrow-right" style="color: var(--um-primary-gold);"></i> العودة
                        </button>
                    </div>
                </div>
                <div class="action-buttons-wrapper" style="background: var(--um-bg-white); border-radius: var(--um-radius); padding: 12px 20px; margin-bottom: 20px; border: 1px solid rgba(74,111,165,0.04); box-shadow: var(--um-shadow-sm);">
                    <div class="action-buttons" style="display: flex; flex-wrap: wrap; justify-content: space-between; gap: 10px;">
                        <button id="addUserBtn" class="action-btn" style="padding: 8px 16px; border: 2px solid var(--um-border); border-radius: var(--um-radius); cursor: pointer; font-weight: 500; transition: var(--um-transition); display: inline-flex; align-items: center; gap: 8px; font-size: 13px; flex: 1; justify-content: center; min-width: 90px; background: var(--um-bg-white); color: var(--um-gray-700);">
                            <i class="fas fa-user-plus" style="color: var(--um-primary-gold);"></i> إضافة مستخدم
                        </button>
                        <button id="editUserBtn" class="action-btn" style="padding: 8px 16px; border: 2px solid var(--um-border); border-radius: var(--um-radius); cursor: pointer; font-weight: 500; transition: var(--um-transition); display: inline-flex; align-items: center; gap: 8px; font-size: 13px; flex: 1; justify-content: center; min-width: 90px; background: var(--um-bg-white); color: var(--um-gray-700);">
                            <i class="fas fa-user-edit" style="color: var(--um-primary-gold);"></i> تعديل
                        </button>
                        <button id="deleteUserBtn" class="action-btn" style="padding: 8px 16px; border: 2px solid var(--um-border); border-radius: var(--um-radius); cursor: pointer; font-weight: 500; transition: var(--um-transition); display: inline-flex; align-items: center; gap: 8px; font-size: 13px; flex: 1; justify-content: center; min-width: 90px; background: var(--um-bg-white); color: var(--um-gray-700);">
                            <i class="fas fa-user-minus" style="color: var(--um-primary-gold);"></i> حذف
                        </button>
                        <button id="activateUserBtn" class="action-btn" style="padding: 8px 16px; border: 2px solid var(--um-border); border-radius: var(--um-radius); cursor: pointer; font-weight: 500; transition: var(--um-transition); display: inline-flex; align-items: center; gap: 8px; font-size: 13px; flex: 1; justify-content: center; min-width: 90px; background: var(--um-bg-white); color: var(--um-gray-700);">
                            <i class="fas fa-user-check" style="color: var(--um-primary-gold);"></i> تفعيل
                        </button>
                        <button id="deactivateUserBtn" class="action-btn" style="padding: 8px 16px; border: 2px solid var(--um-border); border-radius: var(--um-radius); cursor: pointer; font-weight: 500; transition: var(--um-transition); display: inline-flex; align-items: center; gap: 8px; font-size: 13px; flex: 1; justify-content: center; min-width: 90px; background: var(--um-bg-white); color: var(--um-gray-700);">
                            <i class="fas fa-user-slash" style="color: var(--um-primary-gold);"></i> تعطيل
                        </button>
                    </div>
                </div>
                <div class="selected-count-bar">
                    <span id="selectedCount" class="selected-count" style="display: none; background: linear-gradient(135deg, var(--um-primary-light), var(--um-primary-soft)); color: white; padding: 5px 14px; border-radius: var(--um-radius-full); font-size: 12px; font-weight: 500;"></span>
                </div>
                <div class="users-table-container" style="background: var(--um-bg-white); border-radius: var(--um-radius-lg); overflow: hidden; border: 1px solid rgba(74,111,165,0.04); box-shadow: var(--um-shadow-sm);">
                    <div style="overflow-x: auto;">
                        <table class="users-table" style="width: 100%; border-collapse: collapse;">
                            <thead>
                                <tr style="background: linear-gradient(135deg, var(--um-primary-light), var(--um-primary-soft)); color: white;">
                                    <th style="padding: 14px 12px; font-weight: 600; font-size: 14px; border-bottom: 3px solid var(--um-primary-gold); text-align: center; border-left: 1px solid rgba(255,255,255,0.08);">
                                        <input type="checkbox" id="selectAllCheckbox" style="width:18px;height:18px;cursor:pointer; accent-color: var(--um-primary-gold);">
                                    </th>
                                    <th style="padding: 14px 12px; font-weight: 600; font-size: 14px; border-bottom: 3px solid var(--um-primary-gold); text-align: center; border-left: 1px solid rgba(255,255,255,0.08);">#</th>
                                    <th style="padding: 14px 12px; font-weight: 600; font-size: 14px; border-bottom: 3px solid var(--um-primary-gold); text-align: right; border-left: 1px solid rgba(255,255,255,0.08);">المستخدم</th>
                                    <th style="padding: 14px 12px; font-weight: 600; font-size: 14px; border-bottom: 3px solid var(--um-primary-gold); text-align: right; border-left: 1px solid rgba(255,255,255,0.08);">الاسم الكامل</th>
                                    <th style="padding: 14px 12px; font-weight: 600; font-size: 14px; border-bottom: 3px solid var(--um-primary-gold); text-align: center; border-left: 1px solid rgba(255,255,255,0.08);">النوع</th>
                                    <th style="padding: 14px 12px; font-weight: 600; font-size: 14px; border-bottom: 3px solid var(--um-primary-gold); text-align: center; border-left: 1px solid rgba(255,255,255,0.08);">الحالة</th>
                                </tr>
                            </thead>
                            <tbody id="usersTableBody">${this.renderTableRows()}</tbody>
                        </table>
                    </div>
                </div>
                <div class="page-footer" style="margin-top: 20px; text-align: center; color: var(--um-gray-500); font-size: 12px; padding: 10px; background: var(--um-bg-white); border-radius: var(--um-radius); border: 1px solid rgba(74,111,165,0.04);">
                    <i class="fas fa-info-circle" style="color: var(--um-primary-gold);"></i> إجمالي ${this.filteredUsers.length} مستخدم
                    ${this.filteredUsers.length > 0 ? ` | عرض ${this.filteredUsers.length} من ${this.users.length} إجمالي` : ''}
                </div>
            </div>
        `;
    }

    attachEvents() {
        const searchInput = document.getElementById('userSearch');
        const searchIcon = document.getElementById('searchLoadingIcon');
        let timeout;
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                if (searchIcon) searchIcon.classList.add('show');
                clearTimeout(timeout);
                timeout = setTimeout(() => {
                    this.searchTerm = e.target.value;
                    this.applyFilters();
                    this.clearSelection();
                    this.updateTable();
                    if (searchIcon) searchIcon.classList.remove('show');
                }, 300);
            });
        }

        document.getElementById('userTypeFilter')?.addEventListener('change', (e) => {
            this.typeFilter = e.target.value;
            this.applyFilters();
            this.clearSelection();
            this.updateTable();
        });

        document.getElementById('userStatusFilter')?.addEventListener('change', (e) => {
            this.statusFilter = e.target.value;
            this.applyFilters();
            this.clearSelection();
            this.updateTable();
        });

        document.getElementById('selectAllCheckbox')?.addEventListener('change', () => this.handleSelectAll());

        document.getElementById('usersTableBody')?.addEventListener('change', (e) => {
            if (e.target.classList?.contains('user-checkbox')) {
                this.handleUserSelect(parseInt(e.target.dataset.id));
            }
        });

        document.getElementById('addUserBtn')?.addEventListener('click', () => this.showAddUserPage());
        document.getElementById('editUserBtn')?.addEventListener('click', () => this.showEditUserPage());
        document.getElementById('deleteUserBtn')?.addEventListener('click', () => this.showDeleteUser());
        document.getElementById('activateUserBtn')?.addEventListener('click', () => this.toggleUserStatus(true));
        document.getElementById('deactivateUserBtn')?.addEventListener('click', () => this.toggleUserStatus(false));
        document.getElementById('showStatsBtn')?.addEventListener('click', () => this.showStatistics());
        document.getElementById('showArchiveBtn')?.addEventListener('click', () => this.showArchiveModal());
        document.getElementById('backToAdminBtn')?.addEventListener('click', () => {
            document.getElementById('dynamicContent').innerHTML = '';
            const container = document.getElementById('dynamicContent');
            container.innerHTML = `
                <div class="admin-permissions-container" style="padding: 20px; background: var(--um-bg-page); border-radius: var(--um-radius-lg); border: 1px solid rgba(74,111,165,0.04);">
                    <h2 style="margin-bottom:20px; color: var(--um-gray-700);"><i class="fas fa-user-shield" style="color: var(--um-primary-gold);"></i> الإدارة والصلاحيات</h2>
                    <div class="admin-cards-grid" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px;">
                        <div class="admin-action-card" data-action="add-student" style="background: var(--um-bg-white); padding: 20px; border-radius: var(--um-radius); text-align: center; cursor: pointer; transition: var(--um-transition); border: 1px solid rgba(74,111,165,0.04); box-shadow: var(--um-shadow-sm);">
                            <i class="fas fa-user-plus" style="font-size: 32px; color: var(--um-primary-gold); margin-bottom: 10px;"></i>
                            <h3 style="color: var(--um-gray-700);">إضافة طالب</h3>
                            <p style="color: var(--um-gray-500);">إضافة طالب جديد</p>
                        </div>
                        <div class="admin-action-card" data-action="manage-subjects" style="background: var(--um-bg-white); padding: 20px; border-radius: var(--um-radius); text-align: center; cursor: pointer; transition: var(--um-transition); border: 1px solid rgba(74,111,165,0.04); box-shadow: var(--um-shadow-sm);">
                            <i class="fas fa-book" style="font-size: 32px; color: var(--um-primary-gold); margin-bottom: 10px;"></i>
                            <h3 style="color: var(--um-gray-700);">إدارة المواد</h3>
                            <p style="color: var(--um-gray-500);">إضافة وتعديل المواد</p>
                        </div>
                        <div class="admin-action-card" data-action="manage-fees" style="background: var(--um-bg-white); padding: 20px; border-radius: var(--um-radius); text-align: center; cursor: pointer; transition: var(--um-transition); border: 1px solid rgba(74,111,165,0.04); box-shadow: var(--um-shadow-sm);">
                            <i class="fas fa-coins" style="font-size: 32px; color: var(--um-primary-gold); margin-bottom: 10px;"></i>
                            <h3 style="color: var(--um-gray-700);">إدارة الرسوم</h3>
                            <p style="color: var(--um-gray-500);">تحديد الرسوم الدراسية</p>
                        </div>
                        <div class="admin-action-card" data-action="user-management" style="background: var(--um-bg-white); padding: 20px; border-radius: var(--um-radius); text-align: center; cursor: pointer; transition: var(--um-transition); border: 1px solid rgba(74,111,165,0.04); box-shadow: var(--um-shadow-sm);">
                            <i class="fas fa-users-cog" style="font-size: 32px; color: var(--um-primary-gold); margin-bottom: 10px;"></i>
                            <h3 style="color: var(--um-gray-700);">إدارة المستخدمين</h3>
                            <p style="color: var(--um-gray-500);">إدارة حسابات المستخدمين</p>
                        </div>
                    </div>
                </div>
            `;
            // إعادة ربط الأحداث
            container.querySelectorAll('.admin-action-card').forEach(card => {
                card.addEventListener('click', async () => {
                    const action = card.getAttribute('data-action');
                    if (action === 'add-student') {
                        const addStudent = new AddStudent();
                        await addStudent.show();
                    } else if (action === 'manage-subjects') {
                        const manageSubjects = new ManageSubjects();
                        await manageSubjects.show();
                    } else if (action === 'manage-fees') {
                        const manageFees = new ManageFees();
                        await manageFees.show();
                    } else if (action === 'user-management') {
                        const userManagement = new UserManagement();
                        await userManagement.show();
                    }
                });
            });
        });
    }
}

// ============================================================
// تصدير الكلاس للاستخدام في الصفحة الرئيسية
// ============================================================
if (typeof module !== 'undefined' && module.exports) {
    module.exports = UserManagement;
}