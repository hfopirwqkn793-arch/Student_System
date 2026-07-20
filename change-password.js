// ============================================================
// ملف: change-password.js
// كلاس تغيير كلمة المرور - نسخة مبسطة (بدون رسائل أو مؤشرات)
// ============================================================

class ChangePassword {
    constructor() {
        this.container = document.getElementById('dynamicContent');
        this.api = new RealAPI();
        this.auth = new AuthManager();
        this.validator = new ValidationService();
    }

    async render() {
        if (!this.container) return;
        this.showLoading();

        try {
            this.container.innerHTML = `
                <div class="change-password-page">
                    <!-- رأس الصفحة بنفس نمط الصفحات الأخرى -->
                    <div class="page-header" style="margin-bottom:25px;">
                        <div class="page-header-content">
                            <h1 class="page-title" style="color:var(--admin-gray-700); font-size:1.5rem; font-weight:700; display:flex; align-items:center; gap:10px;">
                                <i class="fas fa-key" style="color:var(--admin-primary-gold);"></i> تغيير كلمة المرور
                            </h1>
                            <p class="page-subtitle" style="color:var(--admin-gray-500); font-size:0.9rem; margin-top:4px;">
                                أدخل البيانات التالية لتحديث كلمة المرور
                            </p>
                        </div>
                    </div>

                    <!-- بطاقة البيانات بنفس تصميم البطاقات الأخرى -->
                    <div class="data-card" style="max-width:500px; margin:0 auto;">
                        <div class="card-body" style="padding:25px 30px;">

                            <!-- كلمة المرور الحالية -->
                            <div class="form-group" style="margin-bottom:18px;">
                                <label style="display:block; margin-bottom:6px; font-weight:600; color:var(--admin-gray-700); font-size:0.9rem;">
                                    <i class="fas fa-lock" style="color:var(--admin-primary-gold); margin-left:6px;"></i> كلمة المرور الحالية
                                </label>
                                <input type="password" id="oldPassword" placeholder="أدخل كلمة المرور الحالية"
                                       style="width:100%; padding:10px 16px; border:2px solid var(--admin-border); border-radius:var(--admin-radius); font-size:0.95rem; background:var(--admin-bg-white); color:var(--admin-gray-700); transition:var(--admin-transition);">
                            </div>

                            <!-- كلمة المرور الجديدة -->
                            <div class="form-group" style="margin-bottom:18px;">
                                <label style="display:block; margin-bottom:6px; font-weight:600; color:var(--admin-gray-700); font-size:0.9rem;">
                                    <i class="fas fa-key" style="color:var(--admin-primary-gold); margin-left:6px;"></i> كلمة المرور الجديدة
                                </label>
                                <input type="password" id="newPassword" placeholder="أدخل كلمة المرور الجديدة"
                                       style="width:100%; padding:10px 16px; border:2px solid var(--admin-border); border-radius:var(--admin-radius); font-size:0.95rem; background:var(--admin-bg-white); color:var(--admin-gray-700); transition:var(--admin-transition);">
                            </div>

                            <!-- تأكيد كلمة المرور -->
                            <div class="form-group" style="margin-bottom:22px;">
                                <label style="display:block; margin-bottom:6px; font-weight:600; color:var(--admin-gray-700); font-size:0.9rem;">
                                    <i class="fas fa-check-circle" style="color:var(--admin-primary-gold); margin-left:6px;"></i> تأكيد كلمة المرور الجديدة
                                </label>
                                <input type="password" id="confirmPassword" placeholder="أعد إدخال كلمة المرور الجديدة"
                                       style="width:100%; padding:10px 16px; border:2px solid var(--admin-border); border-radius:var(--admin-radius); font-size:0.95rem; background:var(--admin-bg-white); color:var(--admin-gray-700); transition:var(--admin-transition);">
                            </div>

                            <!-- زر التغيير -->
                            <button id="changePasswordBtn" class="btn btn-primary btn-lg" 
                                    style="width:100%; padding:12px; font-size:1rem; border-radius:var(--admin-radius); display:flex; align-items:center; justify-content:center; gap:8px; background:linear-gradient(135deg, var(--admin-primary-light), var(--admin-primary-soft)); border:none; color:white; cursor:pointer; transition:var(--admin-transition);">
                                <i class="fas fa-save"></i> تغيير كلمة المرور
                            </button>
                        </div>
                    </div>
                </div>
            `;

            this.bindEvents();

        } catch (error) {
            console.error('خطأ:', error);
            this.showError('حدث خطأ في تحميل الصفحة');
        }
    }

    // ===== ربط الأحداث (مبسط) =====
    bindEvents() {
        const changeBtn = document.getElementById('changePasswordBtn');
        changeBtn?.addEventListener('click', () => {
            this.handleChangePassword();
        });

        // السماح بالضغط على Enter في أي حقل
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                const active = document.activeElement;
                if (active?.id === 'oldPassword' || active?.id === 'newPassword' || active?.id === 'confirmPassword') {
                    this.handleChangePassword();
                }
            }
        });
    }

    // ===== دوال التحقق (محذوفة الاستخدام ولكن محفوظة للتوافق) =====
    // (تم إزالة checkPasswordStrength, updateRequirement, checkMatch لأنها غير مستخدمة)

    // ===== معالج تغيير كلمة المرور =====
    async handleChangePassword() {
        const oldPassword = document.getElementById('oldPassword')?.value || '';
        const newPassword = document.getElementById('newPassword')?.value || '';
        const confirmPassword = document.getElementById('confirmPassword')?.value || '';
        const changeBtn = document.getElementById('changePasswordBtn');

        if (!changeBtn) return;

        // التحقق من الحقول
        if (!oldPassword || !newPassword || !confirmPassword) {
            if (typeof showToast === 'function') {
                showToast('الرجاء ملء جميع الحقول', 'warning');
            } else {
                alert('الرجاء ملء جميع الحقول');
            }
            return;
        }

        if (newPassword !== confirmPassword) {
            if (typeof showToast === 'function') {
                showToast('كلمة المرور الجديدة غير متطابقة مع تأكيدها', 'error');
            } else {
                alert('كلمة المرور الجديدة غير متطابقة مع تأكيدها');
            }
            return;
        }

        const validation = this.validator.validatePassword(newPassword);
        if (!validation.valid) {
            if (typeof showToast === 'function') {
                showToast(validation.message, 'error');
            } else {
                alert(validation.message);
            }
            return;
        }

        changeBtn.disabled = true;
        changeBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري التغيير...';

        try {
            const userId = this.auth.getUserId();

            if (!userId) {
                if (typeof showToast === 'function') {
                    showToast('لم يتم العثور على معرف المستخدم', 'error');
                } else {
                    alert('لم يتم العثور على معرف المستخدم');
                }
                changeBtn.disabled = false;
                changeBtn.innerHTML = '<i class="fas fa-save"></i> تغيير كلمة المرور';
                return;
            }

            const result = await this.api.changePassword(userId, oldPassword, newPassword);

            if (result && result.success) {
                // نجاح
                if (typeof showToast === 'function') {
                    showToast('✅ تم تغيير كلمة المرور بنجاح', 'success');
                } else {
                    alert('تم تغيير كلمة المرور بنجاح');
                }
                // تفريغ الحقول
                document.getElementById('oldPassword').value = '';
                document.getElementById('newPassword').value = '';
                document.getElementById('confirmPassword').value = '';
            } else {
                const errorMsg = result?.message || 'فشل تغيير كلمة المرور. يرجى التحقق من كلمة المرور الحالية';
                if (typeof showToast === 'function') {
                    showToast(errorMsg, 'error');
                } else {
                    alert(errorMsg);
                }
            }

        } catch (error) {
            console.error('خطأ:', error);
            if (typeof showToast === 'function') {
                showToast('حدث خطأ غير متوقع. يرجى المحاولة مرة أخرى', 'error');
            } else {
                alert('حدث خطأ غير متوقع. يرجى المحاولة مرة أخرى');
            }
        } finally {
            changeBtn.disabled = false;
            changeBtn.innerHTML = '<i class="fas fa-save"></i> تغيير كلمة المرور';
        }
    }

    // ===== دوال مساعدة =====
    showLoading() {
        if (this.container) {
            this.container.innerHTML = `
                <div class="loading-container" style="display:flex; flex-direction:column; align-items:center; justify-content:center; padding:60px 20px; text-align:center;">
                    <i class="fas fa-spinner fa-spin" style="font-size:3rem; color:var(--admin-primary-gold); margin-bottom:20px;"></i>
                    <p style="color:var(--admin-gray-500); font-size:1.1rem;">جاري تحميل صفحة تغيير كلمة المرور...</p>
                </div>
            `;
        }
    }

    showError(message) {
        if (typeof showErrorMessage === 'function') {
            showErrorMessage(message, 'error');
        } else {
            alert(message);
        }
    }
}

if (typeof window !== 'undefined') {
    window.ChangePassword = ChangePassword;
}