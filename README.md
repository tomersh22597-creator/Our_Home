# הגיליון המשותף — הבית של תומר ומיטב (`Our_Home`)

> **מסמך אפיון הנדסי, ארכיטקטורת מערכת, מבנה קבצים ופירוט סכמת בסיס הנתונים (Single Source of Truth)**
>
> **כתובת ייצור (Production):** `https://tomersh22597-creator.github.io/Our_Home/`
>
> **סביבת ענן:** Supabase (PostgreSQL + Auth + Storage + Realtime) + GitHub Actions

## תוכן עניינים

1. [חזון המערכת וארכיטקטורה כללית](#1-חזון-המערכת-וארכיטקטורה-כללית)
2. [מפת קבצי הפרויקט ולוגיקה פנימית (Frontend & Automation)](#2-מפת-קבצי-הפרויקט-ולוגיקה-פנימית-frontend--automation)
3. [תרשים ישויות וקשרים בבסיס הנתונים (ERD)](#3-תרשים-ישויות-וקשרים-בבסיס-הנתונים-erd)
4. [פירוט טבלאות בסיס הנתונים, עמודות, ערכים ותלויות](#4-פירוט-טבלאות-בסיס-הנתונים-עמודות-ערכים-ותלויות)
5. [מודל האבטחה, הרשאות ו-Storage](#5-מודל-האבטחה-הרשאות-ו-storage)
6. [אלגוריתמים וזרימות עסקיות מרכזיות (Business Logic)](#6-אלגוריתמים-וזרימות-עסקיות-מרכזיות-business-logic)
7. [הנחיות להמשך פיתוח, תחזוקה ודיוק האפיון](#7-הנחיות-להמשך-פיתוח-תחזוקה-ודיוק-האפיון)

---

## 1. חזון המערכת וארכיטקטורה כללית

המערכת היא אפליקציית ווב מתקדמת (**PWA — Progressive Web App**) המותאמת למחשב ולאייפון, שנועדה לנהל במשותף את כל ההיבטים התפעוליים והכלכליים של הבית והטיולים של תומר ומיטב:

* **הפרדת מרחבים כלכליים (`spaces`):** ניהול מאזן עצמאי לבית השוטף ולכל טיול (פעיל או בארכיון) ללא ערבוב הוצאות.
* **ניהול כספים ומט״ח (`expenses` & `settlement_periods`):** תמיכה בחלוקה גמישה (50/50, אחוזים או סכום מדויק), המרת מט״ח ידנית לאחר חיוב אשראי, וסגירת מחזורי התחשבנות לארכיון היסטורי מבלי למחוק נתונים.
* **לוח קניות ממוגנט (`shopping_items` & `frequent_products`):** ניהול קניות לפי מחלקות בסופר עם סימון אופטימי מיידי במובייל (`0ms`), כפתור **"בחר הכל ✓" / "בטל בחירת הכל"**, מנגנון נעילה למניעת דריסות בזמן לחיצות מהירות, סרגל מוצרים קבועים וגשר אוטומטי להזנת הוצאה בסיום הקנייה.
* **משימות וחשבונות חוזרים (`tasks_and_bills`):** ניהול משימות וחשבונות דו-חודשיים/חודשיים עם קידום תאריך יעד אוטומטי בעת תשלום.
* **לוח הפתעות ופתקי ממו (`memos_and_upgrades`):** תקשורת הדדית והודעות שדרוג מערכת עם תנאי שחרור חכמים (מיידי, תאריך יעד, או ברגע שהמאזן בבית מתאפס ל-`₪0`) ומנגנון השתקה.
* **זמינות רציפה ללא השהיה (`GitHub Actions`):** משימת Cron אוטומטית הדוגמת את מסד הנתונים אחת ל-3 ימים ומונעת מפרויקט ה-Supabase להיכנס למצב שינה.

### תרשים זרימת מידע (System Data Flow)

```mermaid
flowchart LR
    subgraph Client ["דפדפן / אייפון PWA (GitHub Pages)"]
        UI["שכבת תצוגה<br/>js/ui/*.js + css/*.css"]
        State["זיכרון מקומי<br/>js/state.js"]
        API["שכבת תקשורת<br/>js/api.js (Optimistic UI)"]
        Auth["אימות וחיבור<br/>js/supabaseClient.js"]
    end

    subgraph Automation ["GitHub Actions (CI/CD & Keep-Alive)"]
        Cron["keep-supabase-alive.yml<br/>Ping כל 3 ימים (Cron)"]
    end

    subgraph Cloud ["ענן Supabase"]
        OAuth["Google OAuth +<br/>Trigger בדיקת מייל"]
        DB[("PostgreSQL DB<br/>7 טבלאות + RLS")]
        Storage[("Storage Bucket<br/>avatars (פרטי)")]
        RT["Realtime Engine<br/>WebSockets"]
    end

    Auth <-->|"OAuth Token + Whitelist"| OAuth
    UI <-->|"קריאה / רינדור"| State
    UI -->|"פעולות משתמש"| API
    API -->|"SQL Queries + .select() Verification"| DB
    API <-->|"Signed URLs / Upload"| Storage
    DB -->|"שידור שינויים חיים"| RT
    RT -->|"עדכון (נחסם בזמן pendingShopLocks)"| API
    Cron -->|"GET /rest/v1/spaces"| DB
```

---

## 2. מפת קבצי הפרויקט ולוגיקה פנימית (Frontend & Automation)

הפרויקט בנוי ללא כלי Build חיצוניים (Vanilla ES6 Modules + CSS Variables), כך שכל קובץ אחראי על תחום יחיד וניתן לעריכה מבודדת.

### א. קבצי שורש, נכסים ואוטומציה (Root, Assets & Workflows)

| נתיב הקובץ | תפקיד במערכת | לוגיקה מרכזית ואופן פעולה |
| :--- | :--- | :--- |
| **`index.html`** | שלד האפליקציה (Entry HTML) | מכיל שני מיכלים ראשיים מתחלפים: `#auth-screen` (מסך התחברות Google) ו-`#app-shell` (מעטפת האפליקציה). עד שהאימות מול טבלת `allowed_users` לא מושלם בהצלחה, `#app-shell` נשאר עם תכונת `hidden`. מקשר גם לאייקוני PNG/SVG עבור דפדפנים ו-iOS, ומכיל את `#modal`, `#photo-file` ו-`#toast`. |
| **`manifest.json`** | קובץ מנשר PWA | מגדיר `display: "standalone"`, כיוון `dir: "rtl"`, שפה `he`, אייקונים (`icon-512.png` ו-`icon.svg`) וצבעי נושא (`#2E5A44` ו-`#F5F1EB`), כדי שהוספה למסך הבית באייפון תפעיל את האתר כאפליקציה עצמאית ללא שורת כתובת. |
| **`images/icon.svg`** | אייקון וקטורי לדפדפנים | גרפיקה וקטורית של נוף השקיעה, הים, גג אצטדיון בלומפילד וקו העצים עבור לשוניות הדפדפן. |
| **`images/apple-touch-icon.png`** | אייקון מסך הבית באייפון | קובץ PNG אטום בגודל `180x180` פיקסלים עבור `apple-touch-icon` של iOS Safari. |
| **`images/icon-512.png`** | אייקון PWA ברזולוציה גבוהה | קובץ PNG בגודל `512x512` פיקסלים עבור מניפסט ה-PWA והתקנות מסך בית. |
| **`.github/workflows/keep-supabase-alive.yml`** | אוטומציית מניעת השהיית שרת | קובץ GitHub Action המופעל אוטומטית כל 3 ימים (`cron: '0 9 */3 * *'`) וגם ידנית (`workflow_dispatch`). שולח בקשת `GET` מאומתת באמצעות `SUPABASE_URL` ו-`SUPABASE_PUBLISHABLE_KEY` (השמורים ב-Repository Secrets) אל `/rest/v1/spaces?select=id&limit=1`, ומוודא קבלת סטטוס `200` כדי לאפס את שעון חוסר הפעילות של Supabase. |
| **`README.md`** | מסמך אפיון ותיעוד | מסמך זה — מרכז את כלל הלוגיקה ההנדסית, מבנה הקבצים, תרשימי ה-DB וחוקי המערכת. |

### ב. שכבת העיצוב (`css/`)

| נתיב הקובץ | תפקיד במערכת | לוגיקה מרכזית ואופן פעולה |
| :--- | :--- | :--- |
| **`css/variables.css`** | משתני עיצוב (Design Tokens) | מגדיר את פלטת הצבעים המגזינית (`--bg-linen`, `--bg-paper`, `--theme-main`), הגופנים (`Heebo`, `Frank Ruhl Libre`, `Amatic SC`) וצבעי פתקי הממו. מכיל מחלקה `body.space-trip` שמשנה אוטומטית את צבעי הנושא מירוק-מרווה (`#2E5A44`) לטרקוטה (`#B85032`) כאשר עוברים למרחב טיול. |
| **`css/layout.css`** | פריסת שלד וניווט | מעצב את מסך ההתחברות, הכותרת העליונה, בורר המרחבים האופקי (`.spaces-bar`), סרגל 6 הטאבים, ורשתות העמודות (`.cols-2`, `.grid-cards`) עם נקודות שבירה לרספונסיביות מלאה במובייל (`780px`). |
| **`css/components.css`** | רכיבי UI רב-פעמיים | מעצב כרטיסי `.card`, כפתורים (`.btn-primary`, `.btn-accent`), תגיות סטטוס (`.tag`), מסגרות הפולארויד עם הוואשי-טייפ (`.polaroid`), לוח המקרר הממוגנט (`.fridge-board`), החלון המודאלי (`.dialog`), טפסי ההזנה וכלל `@media (max-width: 768px)` (`font-size: 16px !important`) למניעת זום אוטומטי ב-iOS Safari. |
| **`css/views.css`** | עיצוב ייעודי לטאבים | מעצב רכיבים ספציפיים לכל מסך: כרטיס המאזן הראשי (`.hero-card`), 4 תיבות המדדים (`.stats-grid`), רשימת ההתראות (`.alert-row`), גרף עמודות הקטגוריות (`.cat-bar`), פתקי הממו (`.sticky-note`), ומחלקת `.shop-item-row` (`min-height: 48px`, `touch-action: manipulation`, תיבת סימון `22px`) לביטול השהיית מגע ברשימת הקניות. |

### ג. שכבת הליבה והנתונים (`js/`)

| נתיב הקובץ | תפקיד במערכת | לוגיקה מרכזית ואופן פעולה |
| :--- | :--- | :--- |
| **`js/config.js`** | הגדרות וקבועים | מחזיק את `SUPABASE_CONFIG` (`url` ו-`publishableKey`), מילון המטבעות (`CURRENCIES`: `ILS`, `USD`, `EUR`, `GBP`, `INR`, `THB`), רשימת 8 קטגוריות ההוצאות (`EXPENSE_CATEGORIES`) ו-7 מחלקות הסופר (`SHOP_DEPARTMENTS`). |
| **`js/supabaseClient.js`** | לקוח Supabase ואימות | מאתחל את חיבור ה-SDK, מנהל התחברות `signInWithGoogle()` עם חזרה מדויקת לכתובת האתר, ואימות הרשאות דרך `verifyHouseholdUser()` שבודק אם המייל של המשתמש קיים בטבלת `allowed_users` ומחזיר את תפקידו (`tomer` או `meitav`). |
| **`js/state.js`** | ניהול מצב בזיכרון (State) | מחזיק אובייקט `state` מרכזי עם פרטי המשתמש המחובר, `activeSpaceId`, `activeTab`, `taskFilter`, וכל רשימות הנתונים שנטענו מהענן (`spaces`, `periods`, `expenses`, `shoppingItems`, `frequentProducts`, `tasksAndBills`, `memosAndUpgrades`, `avatars`). מספק פונקציות עזר כמו `getActiveSpace()` ו-`personName()`. |
| **`js/utils.js`** | חישובים מתמטיים ועזרים | כולל את מנוע חישוב החוב (`calcNetTomer` ו-`getDebtSummary`), מחולל ההתראות החכמות (`buildReminders`), חישובי תאריכים חוזרים (`addDays`, `addMonths`), ייצוא לקובץ CSV עם קידוד `UTF-8 BOM` לתמיכה בעברית ב-Excel (`exportSpaceExpensesCSV`), ודחיסת תמונות פולארויד בצד הלקוח (`compressImageFile`). |
| **`js/api.js`** | שכבת תקשורת מול הענן | מבצע את כל קריאות ה-SQL מול Supabase (`loadAllData` בטעינה מקבילית של 7 טבלאות), קישורים חתומים לתמונות (`refreshAvatarUrls`), פעולות CRUD, ערוץ `Realtime` (`subscribeRealtime`), ופונקציות עדכון אופטימי לקניות (`toggleShoppingItemOptimistic`, `toggleAllShoppingItemsOptimistic`) עם נעילת `pendingShopLocks` ואימות `.select('id, is_checked')` מול RLS. |
| **`js/app.js`** | בקר ראשי (Controller) | נקודת הכניסה (`bootstrap`): מוודאת התחברות, טוענת נתונים, חושפת את הממשק, בודקת פתקים קופצים (`checkPendingPopups`), מנתבת את כלל הלחיצות (`handleAction`, כולל `toggle-shop` ו-`toggle-all-shop`), ומשהה רענוני Realtime כל עוד `api.pendingShopLocks?.size > 0`. |

### ד. שכבת התצוגות (`js/ui/`)

| נתיב הקובץ | תפקיד במערכת | לוגיקה מרכזית ואופן פעולה |
| :--- | :--- | :--- |
| **`js/ui/modal.js`** | מנהל חלונות קופצים וטפסים | מרנדר ומנהל את כל המודאלים: טופס הוצאה והמרת מט״ח (`openExpenseModal`), סגירת מחזור ואיפוס (`openResetPeriodModal`), הקפצת הפתעות (`openSurprisePopupModal`), התראות הפעמון, הוספת מוצר קבוע, משימות/חשבונות וטיולים. |
| **`js/ui/overviewView.js`** | טאב **סקירה** | מרנדר את שני כרטיסי הפולארויד הדינמיים של תומר ומיטב (שמשנים הבעה, אייקון וטקסט בכתב יד בהתאם למי בפלוס או במינוס), כרטיס המאזן הראשי של המרחב הפעיל, 4 מדדים מהירים, התראות דחופות ו-4 הוצאות אחרונות. |
| **`js/ui/moneyView.js`** | טאב **כספים** | מציג את המאזן הפתוח במרחב, כפתורי פעולה (הוצאה חדשה, סגירת מחזור, ייצוא CSV), גרף התפלגות לפי קטגוריות, רשימת ההוצאות הפתוחות עם תגית `ממתין להמרה לש״ח` במידת הצורך, וארכיון המחזורים שנסגרו. בטיול בארכיון מציג את כלל הוצאות הטיול עם יתרה `₪0`. |
| **`js/ui/shopView.js`** | טאב **קניות** | מציג את רשימת הקניות מחולקת לפי מחלקות בסופר עם שורות לחיצה מלאות (`.shop-item-row`), כפתור **"בחר הכל ✓" / "בטל בחירת הכל"** (`toggle-all-shop`), סרגל הוספה מהירה של מוצרים קבועים (`quick-add-prod`), מחיקת פריט (`data-table="shopping_items"`), וכפתור `סיימנו קנייה וניקוי` (`finish-shop`). |
| **`js/ui/tasksView.js`** | טאב **משימות וחשבונות** | מפצל את המסך לחשבונות לתשלום (עם תגיות `באיחור`/`בקרוב` וכפתור `שילמנו · רשום הוצאה` שמקדם את תאריך החשבון הבא) ולמשימות שוטפות עם מסנן לפי אחראי (`כולם` / `תומר` / `מיטב`). |
| **`js/ui/tripsView.js`** | טאב **טיולים** | מציג כרטיסיות לכל מרחבי הטיולים (פעילים ובארכיון), סכום ההוצאות הכולל בכל טיול, אפשרות לפתיחת טיול חדש או העברה בין פעיל לארכיון. |
| **`js/ui/surprisesView.js`** | טאב **הפתעות ופתקים** | מציג את לוח הפתקים האישיים והשדרוגים, למי הפתק מיועד, מה תנאי השחרור שלו (`מיידי`, `תאריך`, `איפוס מאזן`) והאם הוא כבר הושתק. |

---

## 3. תרשים ישויות וקשרים בבסיס הנתונים (ERD)

```mermaid
erDiagram
    ALLOWED_USERS {
        TEXT email PK "כתובת Gmail מורשית"
        TEXT role "תפקיד קבוע: 'tomer' | 'meitav'"
        TEXT display_name "שם תצוגה: 'תומר' | 'מיטב'"
    }

    SPACES {
        UUID id PK "מזהה מרחב ייחודי"
        TEXT name "שם המרחב (הבית, ונציה, תאילנד...)"
        TEXT icon "אימוג'י מייצג"
        BOOLEAN is_home "TRUE למרחב הבית הראשי בלבד"
        VARCHAR default_currency "מטבע ברירת מחדל: ILS/EUR/THB/GBP/INR"
        BOOLEAN is_archived "TRUE לטיולים היסטוריים סגורים"
        TIMESTAMPTZ created_at "תאריך יצירה"
    }

    SETTLEMENT_PERIODS {
        UUID id PK "מזהה מחזור התחשבנות"
        UUID space_id FK "שיוך למרחב (spaces.id)"
        TEXT title "כותרת המחזור הסגור"
        NUMERIC net_amount_ils "סכום הנטו שאופס בש״ח"
        TEXT settled_by "מי סגר: 'tomer' | 'meitav' | 'even'"
        TIMESTAMPTZ settled_at "מועד סגירת המחזור"
    }

    EXPENSES {
        UUID id PK "מזהה הוצאה ייחודי"
        UUID space_id FK "שיוך למרחב (spaces.id)"
        UUID period_id FK "NULL = פתוח במאזן | UUID = סגור בארכיון"
        TEXT title "תיאור ההוצאה"
        TEXT category "אחת מ-8 הקטגוריות הקבועות"
        TEXT paid_by "מי שילם: 'tomer' | 'meitav'"
        NUMERIC amount_original "סכום במטבע המקורי"
        VARCHAR currency "קוד מטבע: ILS/USD/EUR/GBP/INR/THB"
        NUMERIC fx_rate "שער המרה לש״ח (אופציונלי)"
        NUMERIC amount_ils "סכום מחושב/סופי בש״ח לחישוב מאזן"
        BOOLEAN fx_pending "TRUE אם ממתין לחיוב אשראי סופי"
        NUMERIC split_tomer_pct "אחוז ההשתתפות של תומר (0.00-100.00)"
        DATE expense_date "תאריך ההוצאה"
        TEXT notes "הערות ומקור (למשל Splitwise)"
        TIMESTAMPTZ created_at "זמן יצירה"
        TIMESTAMPTZ updated_at "זמן עדכון אחרון"
    }

    SHOPPING_ITEMS {
        UUID id PK "מזהה פריט ברשימה"
        TEXT title "שם המוצר"
        TEXT department "מחלקה בסופר (7 מחלקות קבועות)"
        BOOLEAN is_checked "TRUE אם סומן ב-V בעגלה"
        TEXT added_by "מי הוסיף: 'tomer' | 'meitav'"
        TIMESTAMPTZ created_at "זמן הוספה"
    }

    FREQUENT_PRODUCTS {
        UUID id PK "מזהה מוצר קבוע"
        TEXT title "שם המוצר הקבוע"
        TEXT department "מחלקת ברירת מחדל בסופר"
    }

    TASKS_AND_BILLS {
        UUID id PK "מזהה משימה או חשבון"
        TEXT item_type "סוג רשומה: 'task' | 'bill'"
        TEXT title "כותרת המשימה / שם החשבון"
        TEXT assigned_to "אחראי: 'tomer' | 'meitav' | 'both'"
        DATE due_date "תאריך יעד / תשלום הבא"
        TEXT recurrence "תדירות: 'none'|'weekly'|'monthly'|'bimonthly'"
        NUMERIC estimated_amount_ils "סכום משוער בש״ח (לחשבונות)"
        BOOLEAN is_done "TRUE אם הושלם (לפריטים חד-פעמיים)"
        TIMESTAMPTZ created_at "זמן יצירה"
    }

    MEMOS_AND_UPGRADES {
        UUID id PK "מזהה פתק ממו / שדרוג"
        TEXT kind "סוג: 'memo' (אישי) | 'upgrade' (מערכת)"
        TEXT title "כותרת הפתק"
        TEXT body "תוכן ההודעה"
        TEXT created_by "מי כתב: 'tomer' | 'meitav'"
        TEXT target_user "למי מיועד: 'tomer' | 'meitav'"
        TEXT release_condition "תנאי הקפצה: 'immediate'|'on_date'|'on_zero_balance'"
        DATE release_date "תאריך הקפצה (כשנבחר on_date)"
        BOOLEAN dismissed_popup "TRUE כשהמקבל לחץ אל תקפיץ יותר"
        TIMESTAMPTZ created_at "זמן יצירה"
    }

    SPACES ||--o{ SETTLEMENT_PERIODS : "מכיל מחזורי ארכיון (ON DELETE CASCADE)"
    SPACES ||--o{ EXPENSES : "משויך למרחב כלכלי (ON DELETE CASCADE)"
    SETTLEMENT_PERIODS ||--o{ EXPENSES : "אורז הוצאות סגורות (ON DELETE SET NULL)"
```

---

## 4. פירוט טבלאות בסיס הנתונים, עמודות, ערכים ותלויות

כל הטבלאות יושבות תחת סכמת `public` ב-PostgreSQL.

### 1. `public.allowed_users` (רשימת מורשים ותפקידים)
* **מטרה:** מיפוי קשיח בין כתובות האימייל של Google לבין הזהויות הלוגיות באפליקציה (`tomer` / `meitav`).
* **עמודות וערכים:**
  * `email` (`TEXT`, `PRIMARY KEY`): כתובת המייל המורשית (`tomersh22597@gmail.com`, `meitav.97@gmail.com`).
  * `role` (`TEXT`, `NOT NULL`, `CHECK (role IN ('tomer', 'meitav'))`): מזהה התפקיד המשמש בכל שאר הטבלאות (`paid_by`, `assigned_to`, `target_user` וכו׳).
  * `display_name` (`TEXT`, `NOT NULL`): השם המוצג בממשק (`תומר`, `מיטב`).
* **תלויות:** משמשת את פונקציית האבטחה `public.is_household_member()` ואת טריגר החסימה בהרשמה.

### 2. `public.spaces` (מרחבים כלכליים — הבית וטיולים)
* **מטרה:** הפרדת מעגלי ההוצאות בין הבית השוטף לבין חופשות וטיולים.
* **עמודות וערכים:**
  * `id` (`UUID`, `PRIMARY KEY`, `DEFAULT gen_random_uuid()`): מזהה המרחב.
  * `name` (`TEXT`, `NOT NULL`): שם המרחב (למשל: `הבית`, `ונציה`, `תאילנד`, `סקוטלנד`, `הודו`).
  * `icon` (`TEXT`, `DEFAULT '🏠'`): אימוג׳י המוצג בכפתור המרחב ובכותרות.
  * `is_home` (`BOOLEAN`, `DEFAULT FALSE`): מסמן את מרחב הבית הראשי (`TRUE` עבור `הבית` בלבד; לא ניתן להעביר מרחב בית לארכיון).
  * `default_currency` (`VARCHAR(3)`, `DEFAULT 'ILS'`): מטבע ברירת המחדל שנבחר אוטומטית בעת פתיחת טופס הוצאה חדשה במרחב זה (`ILS`, `EUR`, `THB`, `GBP`, `INR`, `USD`).
  * `is_archived` (`BOOLEAN`, `DEFAULT FALSE`): כאשר `TRUE`, הטיול מוסתר מסרגל המרחבים העליון ומופיע תחת קטגוריית `בארכיון` בטאב הטיולים.
* **תלויות:** טבלת אב עבור `settlement_periods` ו-`expenses` (`ON DELETE CASCADE`).

### 3. `public.settlement_periods` (ארכיון מחזורי התחשבנות)
* **מטרה:** שמירת היסטוריית סגירות חשבון ואיפוסי יתרה מבלי למחוק את ההוצאות ההיסטוריות.
* **עמודות וערכים:**
  * `id` (`UUID`, `PRIMARY KEY`): מזהה המחזור הסגור.
  * `space_id` (`UUID`, `REFERENCES spaces(id) ON DELETE CASCADE`): המרחב שאליו שייך המחזור.
  * `title` (`TEXT`, `NOT NULL`): שם תיאורי למחזור (למשל: `סגירת · דצמבר 2026` או `סיכום טיול סקוטלנד (סגור)`).
  * `net_amount_ils` (`NUMERIC(10,2)`, `NOT NULL`): סכום ההתחשבנות הכולל של המחזור בש״ח.
  * `settled_by` (`TEXT`, `CHECK (settled_by IN ('tomer', 'meitav', 'even'))`): מי העביר את הכסף לסגירת החוב, או `'even'` אם היתרה הייתה מאוזנת.
  * `settled_at` (`TIMESTAMPTZ`, `DEFAULT now()`): חותמת הזמן של סגירת המחזור.
* **תלויות:** מקושרת ל-`spaces` כטבלת בן, ול-`expenses` כטבלת אב.

### 4. `public.expenses` (טבלת הליבה של ההוצאות)
* **מטרה:** תיעוד כל ההוצאות בבית ובטיולים, תוך שמירה כפולה של מטבע מקור ושווי בש״ח.
* **עמודות וערכים:**
  * `id` (`UUID`, `PRIMARY KEY`): מזהה ההוצאה.
  * `space_id` (`UUID`, `REFERENCES spaces(id) ON DELETE CASCADE`): המרחב הכלכלי שבו בוצעה ההוצאה.
  * `period_id` (`UUID`, `REFERENCES settlement_periods(id) ON DELETE SET NULL`, `NULLABLE`): **שדה מפתח לוגי** — כאשר ערכו `NULL`, ההוצאה נחשבת **פתוחה** ומשתתפת בחישוב המאזן הנוכחי. כאשר ערכו מכיל `UUID` של מחזור סגור, ההוצאה שמורה בהיסטוריה ואינה משפיעה על החוב הפתוח.
  * `title` (`TEXT`, `NOT NULL`): תיאור ההוצאה.
  * `category` (`TEXT`, `NOT NULL`): אחת מ-8 הקטגוריות (`סופר`, `אוכל בחוץ`, `חשבונות`, `שכירות`, `לבית`, `בילויים`, `נסיעות`, `אחר`).
  * `paid_by` (`TEXT`, `CHECK (paid_by IN ('tomer', 'meitav'))`): מי ביצע את התשלום בפועל.
  * `amount_original` (`NUMERIC(10,2)`, `NOT NULL`): הסכום כפי ששולם במטבע המקורי.
  * `currency` (`VARCHAR(3)`, `DEFAULT 'ILS'`): קוד המטבע (`ILS`, `USD`, `EUR`, `GBP`, `INR`, `THB`).
  * `fx_rate` (`NUMERIC(10,4)`, `NULLABLE`): שער ההמרה שנשמר בעת הזנת מט״ח.
  * `amount_ils` (`NUMERIC(10,2)`, `NOT NULL`): **הסכום הקובע בש״ח** שעל פיו מחושבים המאזן, ההתפלגות והחלוקה.
  * `fx_pending` (`BOOLEAN`, `DEFAULT FALSE`): דגל התראה — כאשר `TRUE`, ההוצאה מופיעה בהתראות הפעמון ובכרטיס ההוצאה כ-`ממתין להמרה לש״ח` עד שיעודכן סכום החיוב הסופי מהאשראי.
  * `split_tomer_pct` (`NUMERIC(5,2)`, `DEFAULT 50.00`, `CHECK (0..100)`): אחוז ההוצאה שחל על תומר (החלק של מיטב מחושב תמיד כ-`100 - split_tomer_pct`).
  * `expense_date` (`DATE`, `NOT NULL`): תאריך ביצוע ההוצאה.
  * `notes` (`TEXT`, `NULLABLE`): הערות חופשיות או תיוג מקור הייבוא.

### 5. `public.shopping_items` ו-`public.frequent_products` (רשימת קניות ומוצרים קבועים)
* **`shopping_items`:**
  * `id` (`UUID`, `PRIMARY KEY`), `title` (`TEXT`), `department` (`TEXT` — `פירות וירקות`, `מוצרי חלב`, `בשר ודגים`, `מאפים`, `מזווה`, `ניקיון ופארם`, `אחר`), `is_checked` (`BOOLEAN`, `DEFAULT FALSE`), `added_by` (`'tomer' | 'meitav'`), `created_at` (`TIMESTAMPTZ`).
* **`frequent_products`:**
  * `id` (`UUID`, `PRIMARY KEY`), `title` (`TEXT`), `department` (`TEXT`). משמשת לאכלוס כפתורי ההוספה המהירה מעל רשימת הקניות.

### 6. `public.tasks_and_bills` (משימות שוטפות וחשבונות חוזרים)
* **מטרה:** איחוד ניהול המטלות והחשבונות הקבועים בטבלה אחת.
* **עמודות וערכים:**
  * `id` (`UUID`, `PRIMARY KEY`).
  * `item_type` (`TEXT`, `CHECK (item_type IN ('task', 'bill'))`): מבדיל בין משימה תפעולית לבין חשבון לתשלום.
  * `title` (`TEXT`, `NOT NULL`): שם המשימה או החשבון (למשל: `ארנונה`, `חשמל`, `ועד בית`).
  * `assigned_to` (`TEXT`, `CHECK (assigned_to IN ('tomer', 'meitav', 'both'))`): האחראי לביצוע/תשלום.
  * `due_date` (`DATE`, `NULLABLE`): תאריך יעד לביצוע או מועד התשלום הבא.
  * `recurrence` (`TEXT`, `CHECK (recurrence IN ('none', 'weekly', 'monthly', 'bimonthly'))`): קובע האם סימון ביצוע/תשלום סוגר את הפריט לצמיתות (`none`) או מקדם אוטומטית את `due_date` בשבוע, חודש או חודשיים.
  * `estimated_amount_ils` (`NUMERIC(10,2)`, `NULLABLE`): סכום מוערך לחשבון, המועבר אוטומטית לטופס ההוצאה בעת לחיצה על `שילמנו · רשום הוצאה`.
  * `is_done` (`BOOLEAN`, `DEFAULT FALSE`): סטטוס השלמה (רלוונטי לפריטי `none`).

### 7. `public.memos_and_upgrades` (לוח הפתעות, פתקי ממו ושדרוגים)
* **מטרה:** מנוע הודעות מתוזמנות וקופצות בין בני הזוג, ופרסום עדכוני גרסה באפליקציה.
* **עמודות וערכים:**
  * `id` (`UUID`, `PRIMARY KEY`).
  * `kind` (`TEXT`, `CHECK (kind IN ('memo', 'upgrade'))`): פתק אישי (`memo`) או הודעת שדרוג מערכת (`upgrade`).
  * `title` (`TEXT`, `NOT NULL`), `body` (`TEXT`, `NOT NULL`).
  * `created_by` (`TEXT`, `CHECK (created_by IN ('tomer', 'meitav'))`), `target_user` (`TEXT`, `CHECK (target_user IN ('tomer', 'meitav'))`).
  * `release_condition` (`TEXT`, `CHECK (release_condition IN ('immediate', 'on_date', 'on_zero_balance'))`): תנאי ההקפצה בכניסה לאפליקציה.
  * `release_date` (`DATE`, `NULLABLE`): תאריך היעד כאשר `release_condition = 'on_date'`.
  * `dismissed_popup` (`BOOLEAN`, `DEFAULT FALSE`): כאשר `TRUE`, הפתק נשאר גלוי בלוח הפתקים אך לא יוקפץ שוב כחלון מודאלי בכניסה.

---

## 5. מודל האבטחה, הרשאות ו-Storage

1. **חסימה ברמת ההרשמה (Database Trigger):**
   * טריגר `on_auth_user_created_check_whitelist` על טבלת המערכת `auth.users` מופעל לפני יצירת משתמש חדש (`BEFORE INSERT`). אם כתובת האימייל החוזרת מ-Google OAuth אינה מופיעה בטבלת `public.allowed_users`, הפעולה נדחית עם חריגת `Access denied`.
2. **נעילת שורות (Row Level Security — RLS):**
   * על כל 7 הטבלאות מופעל `ENABLE ROW LEVEL SECURITY` עם מדיניות אחידה הנשענת על הפונקציה `public.is_household_member()` (שבפועל מאמתת ש-`auth.jwt() ->> 'email'` קיים ב-`allowed_users`). כל בקשה אנונימית או ממשתמש חיצוני נחסמת לחלוטין ברמת PostgreSQL.
   * עבור פעולות `UPDATE` (כגון סימון מוצרים בטבלת `public.shopping_items`), נדרשת מדיניות `UPDATE` פעילה לתפקיד `authenticated` בנוסף למדיניות `SELECT`; פונקציית `toggleShoppingItem` מצרפת `.select('id, is_checked')` כדי לזהות חסימת RLS שקטה של `0` שורות ולהתריע למשתמש.
3. **אחסון תמונות פולארויד (`Supabase Storage`):**
   * הוגדר Bucket פרטי (`public = false`) בשם **`avatars`**.
   * התמונות נשמרות תחת השמות הקבועים `tomer.jpg` ו-`meitav.jpg` (עם `upsert: true` ודחיסה בצד הלקוח לגודל מקסימלי של `360px`).
   * הצגת התמונות באפליקציה מתבצעת באמצעות **Signed URLs** התקפים לשעה אחת (`createSignedUrl(..., 3600)`), כך שהתמונות לעולם אינן חשופות בכתובת ציבורית.

---

## 6. אלגוריתמים וזרימות עסקיות מרכזיות (Business Logic)

### א. נוסחת חישוב המאזן נטו (`calcNetTomer`)
המערכת מחשבת את היתרה נטו מנקודת המבט של תומר (`netTomer`) על בסיס כל ההוצאות הפתוחות במרחב (`period_id IS NULL`):

$$
\text{TomerShare}_i = \frac{\text{split\_tomer\_pct}_i}{100} \times \text{amount\_ils}_i
$$

$$
\text{netTomer} = \sum_{i \in \text{OpenExpenses}} \begin{cases} \text{amount\_ils}_i - \text{TomerShare}_i & \text{if } \text{paid\_by}_i = \text{'tomer'} \\ -\text{TomerShare}_i & \text{if } \text{paid\_by}_i = \text{'meitav'} \end{cases}
$$

* **אם $\text{netTomer} > 0.5$:** מיטב חייבת לתומר סכום של $\text{netTomer}$.
* **אם $\text{netTomer} < -0.5$:** תומר חייב למיטב סכום של $|\text{netTomer}|$.
* **אם $|\text{netTomer}| \le 0.5$:** המרחב מוגדר כמאוזן על האפס (`₪0`).

### ב. מנגנון הקפצת הפתעות ושדרוגים (`checkPendingPopups`)
בעת טעינת האפליקציה (`bootstrap`), המערכת סורקת פעם אחת (`popupsCheckedOnce`) את טבלת `memos_and_upgrades` עבור המשתמש המחובר (`target_user === state.user.role`) שטרם הושתקו (`dismissed_popup === false`):
1. `immediate`: קופץ מיד בטעינה.
2. `on_date`: קופץ אם `release_date <= todayISO()`.
3. `on_zero_balance`: מחשב בזמן אמת את `calcNetTomer` עבור מרחב `הבית`, ומקפיץ את ההפתעה רק כאשר $|\text{homeNet}| < 0.5$.

### ג. עדכון אופטימי ברשימת הקניות ומניעת דריסות (`Optimistic UI` & `pendingShopLocks`)
כדי למנוע השהיות רשת או החמצות מגע בסופר באייפון:
1. **עדכון מסך מיידי (`0ms`):** לחיצה על שורת מוצר (`toggle-shop`) או על **"בחר הכל ✓"** (`toggle-all-shop`) משנה מיד את `is_checked` בתוך `state.shoppingItems` ומפעילה `renderApp()` לפני הפנייה לשרת.
2. **נעילת סנכרון זמנית (`pendingShopLocks`):** מזהי הפריטים שנלחצו נשמרים ב-`Set` למשך `2500ms`. כל עוד `pendingShopLocks.size > 0`, מאזין ה-`Realtime` ב-`app.js` מדלג על טעינה חוזרת מהשרת כדי שלא לדרוס לחיצות רצופות.
3. **אימות מול מסד הנתונים ו-Rollback:** השמירה ברקע מתבצעת עם `.update({ is_checked }).eq('id', id).select('id, is_checked')`. רק אם מתקבלת שגיאה או חוזרות `0` שורות, המסך משחזר את המצב הקודם ומציג התראה.

---

## 7. הנחיות להמשך פיתוח, תחזוקה ודיוק האפיון

* **סדר עבודה בשינויי ארכיטקטורה:** בכל הוספת שדה, טבלה או פיצ׳ר חדש — יש לעדכן תחילה את סכמת ה-SQL ב-Supabase (כולל מדיניות RLS מתאימה ל-`SELECT`, `INSERT`, `UPDATE`, `DELETE`), לאחר מכן לעדכן את הפרק המתאים בקובץ `README.md` זה, ורק אז לממש בקוד (`js/api.js` $\leftarrow$ `js/ui/*.js`).
* **אימות פעולות `UPDATE` מול RLS:** ב-Supabase, חסימת RLS על `UPDATE` אינה מחזירה שגיאה אלא מעדכנת `0` שורות בשקט. בכל קריאת `update` קריטית יש לצרף `.select()` ולוודא חזרת רשומה.
* **מניעת השהיית Supabase (`Keep-Alive`):** קובץ האוטומציה `.github/workflows/keep-supabase-alive.yml` פעיל ומריץ דגימת `GET` כל 3 ימים באמצעות ה-Secrets המוגדרים ב-GitHub (`SUPABASE_URL` ו-`SUPABASE_PUBLISHABLE_KEY`). אם מפתח ה-API ב-Supabase יוחלף בעתיד, יש לעדכן אותו במקביל הן ב-`js/config.js` והן תחת **Settings $\rightarrow$ Secrets and variables $\rightarrow$ Actions** ב-GitHub.
* **עבודה שוטפת עם AI:** בכל שיחה עתידית על הרחבת המערכת, ניתן להפנות לקובץ `README.md` זה כבסיס ההנדסי המלא של הפרויקט.