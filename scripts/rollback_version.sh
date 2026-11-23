#!/usr/bin/env bash
# ==============================================================================
# Synergy Cinema VO Studio — Version Rollback & Switcher Tool
# أداة التراجع والتبديل بين الإصدارات بأمان تام وفوري
# ==============================================================================

set -e

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TARGET_VERSION="$1"

cd "$PROJECT_DIR"

print_usage() {
    echo "=================================================================="
    echo " 🎬 أداة إدارة الإصدارات والتراجع — Synergy Cinema VO Studio"
    echo "=================================================================="
    echo "الاستخدام: ./scripts/rollback_version.sh [اسم_الإصدار]"
    echo ""
    echo "الإصدارات المتاحة والمثبتة للتراجع أو التبديل:"
    echo "  • v2.1.0        : أحدث إصدار (نمط جرافيت الحريري المات والواجهة الموحدة)"
    echo "  • v2.0.1        : الإصدار السابق المستقر (مع حفظ وتصدير البريسيتات)"
    echo "  • v2.0.0        : الإصدار الرئيسي المعتمد (Zero-Glitch, Parallel Chunks)"
    echo "  • v1.0.1-beta   : النسخة التجريبية الأولى لمعالجة الصوت البشري"
    echo "  • v1.0.0        : النسخة التأسيسية الأولى"
    echo "  • main          : العودة إلى أحدث كود على الفرع الرئيسي"
    echo ""
    echo "أمثلة عملية:"
    echo "  ./scripts/rollback_version.sh v2.0.1   # تراجع فوري للإصدار السابق"
    echo "  ./scripts/rollback_version.sh v2.1.0   # التبديل إلى إصدار جرافيت المات"
    echo "  ./scripts/rollback_version.sh main     # العودة إلى أحدث كود"
    echo "=================================================================="
}

if [ -z "$TARGET_VERSION" ] || [ "$TARGET_VERSION" == "-h" ] || [ "$TARGET_VERSION" == "--help" ]; then
    print_usage
    exit 0
fi

# تحقق من وجود أي تغييرات غير محفوظة
if ! git diff-index --quiet HEAD --; then
    echo "⚠️ تنبيه: لديك ملفات معدلة غير محفوظة في بيئة العمل."
    echo "يرجى حفظ التغييرات أو عمل commit قبل التراجع."
    exit 1
fi

echo "=================================================================="
echo " 🔄 جاري التبديل إلى الإصدار: $TARGET_VERSION..."
echo "=================================================================="

if [ "$TARGET_VERSION" == "main" ]; then
    git checkout main
    echo "✔ تم التبديل إلى الفرع الرئيسي (main) بنجاح."
else
    # تحقق من صحة الـ Tag
    if ! git rev-parse "$TARGET_VERSION" >/dev/null 2>&1; then
        echo "❌ خطأ: لم يتم العثور على الإصدار '$TARGET_VERSION'."
        echo ""
        print_usage
        exit 1
    fi
    
    git checkout "$TARGET_VERSION"
    echo "✔ تم التراجع/التبديل بنجاح إلى الإصدار: $TARGET_VERSION"
fi

# إعادة بناء المشروع تلقائياً لضمان التوافق
echo "▶ جاري التحقق وبناء الواجهة للتأكد من الجاهزية..."
npm run build > /dev/null

CURRENT_V=$(node -p "require('./package.json').version")
echo "=================================================================="
echo " 🎉 اكتملت العملية بنجاح تام!"
echo " 📌 الإصدار النشط حالياً في الاستوديو: v$CURRENT_V"
echo " 🌐 يمكنك فتح وتجربة الاستوديو على: http://localhost:3000/"
echo " 💡 للعودة إلى أحدث إصدار في أي وقت: ./scripts/rollback_version.sh main"
echo "=================================================================="
