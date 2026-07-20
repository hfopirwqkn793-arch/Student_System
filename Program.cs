using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using StudentAPI.Data;
using StudentAPI.Services;

var builder = WebApplication.CreateBuilder(args);

// ============================
// إضافة خدمات الـ Controllers مع تهيئة JSON
// ============================
builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        // منع التكرار اللانهائي (Reference Loop)
        options.JsonSerializerOptions.ReferenceHandler = ReferenceHandler.IgnoreCycles;

        // تجاهل القيم null لتقليل حجم الـ JSON
        options.JsonSerializerOptions.DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull;

        // تحويل أسماء الخصائص إلى CamelCase للتوافق مع JavaScript
        options.JsonSerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
    });

builder.Services.AddEndpointsApiExplorer();

// ============================
// Swagger مع دعم JWT (يظهر زر Authorize)
// ============================
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "Student API",
        Version = "v1",
        Description = "API لإدارة شؤون الطلاب"
    });

    // تعريف مخطط الأمان Bearer
    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "Bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "أدخل التوكن الخاص بك: Bearer {token}"
    });

    // إلزام جميع الـ Endpoints باستخدام التوكن
    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference
                {
                    Type = ReferenceType.SecurityScheme,
                    Id = "Bearer"
                }
            },
            Array.Empty<string>()
        }
    });
});

// Health Checks
builder.Services.AddHealthChecks();

// ============================
// قاعدة البيانات
// ============================
builder.Services.AddDbContext<DBA10Context>(options =>
    options.UseSqlServer(builder.Configuration.GetConnectionString("DBA10Connection")));

// ============================
// تسجيل خدمات التطبيق (Dependency Injection)
// ============================
builder.Services.AddScoped<IGradeService, GradeService>();

// ============================
// مصادقة JWT
// ============================
var jwtKey = builder.Configuration["Jwt:Key"] ?? "ThisIsASecretKeyForJWTToken1234567890";
var keyBytes = Encoding.UTF8.GetBytes(jwtKey);

builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
})
.AddJwtBearer(options =>
{
    options.RequireHttpsMetadata = false;
    options.SaveToken = true;
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuerSigningKey = true,
        IssuerSigningKey = new SymmetricSecurityKey(keyBytes),
        ValidateIssuer = false,   // يمكن تغيير إلى true مع ValidIssuer
        ValidateAudience = false, // يمكن تغيير إلى true مع ValidAudience
        ValidateLifetime = true,
        ClockSkew = TimeSpan.Zero,
        ValidAlgorithms = new[] { SecurityAlgorithms.HmacSha256 }
    };

    // أحداث تشخيصية (تظهر في Console)
    options.Events = new JwtBearerEvents
    {
        OnMessageReceived = context =>
        {
            var token = context.Request.Headers["Authorization"].FirstOrDefault()?.Split(" ").Last();
            if (string.IsNullOrEmpty(token))
                Console.WriteLine("⚠️ [JWT] لا يوجد توكن في الطلب");
            else
                Console.WriteLine($"✅ [JWT] تم استلام توكن: {token[..Math.Min(30, token.Length)]}...");
            return Task.CompletedTask;
        },
        OnAuthenticationFailed = context =>
        {
            Console.WriteLine($"❌ [JWT] فشل المصادقة: {context.Exception.Message}");
            return Task.CompletedTask;
        },
        OnChallenge = context =>
        {
            Console.WriteLine($"⚠️ [JWT] تحدي المصادقة: {context.ErrorDescription ?? "غير معروف"}");
            return Task.CompletedTask;
        },
        OnTokenValidated = context =>
        {
            var identity = context.Principal?.Identity;
            Console.WriteLine($"✅ [JWT] تم التحقق من التوكن بنجاح للمستخدم: {identity?.Name ?? "غير معروف"}");
            return Task.CompletedTask;
        }
    };
});

// ============================
// CORS
// ============================
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowAll", policy =>
        policy.AllowAnyOrigin()
              .AllowAnyMethod()
              .AllowAnyHeader());
});

var app = builder.Build();

// ============================
// استخدام Swagger في بيئة التطوير
// ============================
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

// ============================
// ترتيب Middleware الصحيح (مهم جداً)
// ============================
app.UseCors("AllowAll");
app.UseAuthentication();   // يقرأ التوكن من الـ Header
app.UseAuthorization();    // يتحقق من الصلاحيات
app.MapControllers();

// ============================
// الملفات الثابتة (HTML, CSS, JS)
// ============================
app.UseDefaultFiles();
app.UseStaticFiles();

// ============================
// Health Check Endpoint
// ============================
app.MapHealthChecks("/health");

app.Run();