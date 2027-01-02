# הגיליון המשותף — הבית של תומר ומיטב (`Our_Home`)

> **מסמך אפיון הנדסי, ארכיטקטורת מערכת, מבנה קבצים ופירוט סכמת בסיס הנתונים (Single Source of Truth)**
>
> **כתובת ייצור (Production):** `https://tomersh22597-creator.github.io/Our_Home/`
>
> **סביבת ענן:** Supabase (PostgreSQL + Auth + Storage + Realtime) + GitHub Actions

## תוכן עניינים

1. [חזון המערכת וארכיטקטורה כללית](#1-%D7%97%D7%96%D7%95%D7%9F-%D7%94%D7%9E%D7%A2%D7%A8%D7%9B%D7%AA-%D7%95%D7%90%D7%A8%D7%9B%D7%99%D7%98%D7%A7%D7%98%D7%95%D7%A8%D7%94-%D7%9B%D7%9C%D7%9C%D7%99%D7%AA)
2. [מפת קבצי הפרויקט ולוגיקה פנימית (Frontend & Automation)](#2-%D7%9E%D7%A4%D7%AA-%D7%A7%D7%91%D7%A6%D7%99-%D7%94%D7%A4%D7%A8%D7%95%D7%99%D7%A7%D7%98-%D7%95%D7%9C%D7%95%D7%92%D7%99%D7%A7%D7%94-%D7%A4%D7%A0%D7%99%D7%9E%D7%99%D7%AA-frontend--automation)
3. [תרשים ישויות וקשרים בבסיס הנתונים (ERD)](#3-%D7%AA%D7%A8%D7%A9%D7%99%D7%9D-%D7%99%D7%A9%D7%95%D7%99%D7%95%D7%AA-%D7%95%D7%A7%D7%A9%D7%A8%D7%99%D7%9D-%D7%91%D7%91%D7%A1%D7%99%D7%A1-%D7%94%D7%A0%D7%AA%D7%95%D7%A0%D7%99%D7%9D-erd)
4. [פירוט טבלאות בסיס הנתונים, עמודות, ערכים ותלויות](#4-%D7%A4%D7%99%D7%A8%D7%95%D7%98-%D7%98%D7%91%D7%9C%D7%90%D7%95%D7%AA-%D7%91%D7%A1%D7%99%D7%A1-%D7%94%D7%A0%D7%AA%D7%95%D7%A0%D7%99%D7%9D-%D7%A2%D7%9E%D7%95%D7%93%D7%95%D7%AA-%D7%A2%D7%A8%D7%9B%D7%99%D7%9D-%D7%95%D7%AA%D7%9C%D7%95%D7%99%D7%95%D7%AA)
5. [מודל האבטחה, הרשאות ו-Storage](#5-%D7%9E%D7%95%D7%93%D7%9C-%D7%94%D7%90%D7%91%D7%98%D7%97%D7%94-%D7%94%D7%A8%D7%A9%D7%90%D7%95%D7%AA-%D7%95-storage)
6. [אלגוריתמים וזרימות עסקיות מרכזיות (Business Logic)](#6-%D7%90%D7%9C%D7%92%D7%95%D7%A8%D7%99%D7%AA%D7%9E%D7%99%D7%9D-%D7%95%D7%96%D7%A8%D7%99%D7%9E%D7%95%D7%AA-%D7%A2%D7%A1%D7%A7%D7%99%D7%95%D7%AA-%D7%9E%D7%A8%D7%9B%D7%96%D7%99%D7%95%D7%AA-business-logic)
7. [הנחיות להמשך פיתוח, תחזוקה ודיוק האפיון](#7-%D7%94%D7%A0%D7%97%D7%99%D7%95%D7%AA-%D7%9C%D7%94%D7%9E%D7%A9%D7%9A-%D7%A4%D7%99%D7%AA%D7%95%D7%97-%D7%AA%D7%97%D7%96%D7%95%D7%A7%D7%94-%D7%95%D7%93%D7%99%D7%95%D7%A7-%D7%94%D7%90%D7%A4%D7%99%D7%95%D7%9F)

## 1. חזון המערכת וארכיטקטורה כללית

המערכת היא אפליקציית ווב מתקדמת (**PWA — Progressive Web App**) המותאמת למחשב ולאייפון (מותקנת דרך Safari ב-`Add to Home Screen` למצב `standalone` עם שורת מצב שקופה `black-translucent`, סנכרון דינמי של רקע ה-`html`/`body` וה-`theme-color` לצבע האישי של המשתמש, וכיסוי וריווח מותאמים ל-Safe Area העליון), בעיצוב נקי וקריא המבוסס על גופן **`Assistant`** ובניסוח עברי טבעי וזורם (בלשון זכר, ללא לוכסנים), שנועדה לנהל במשותף את כל ההיבטים התפעוליים והכלכליים של הבית והטיולים של תומר ומיטב:

* **מסך פתיחה אישי ("כרטיס ביקור זוגי") עם מטמון תמונות ב-`0ms` (`index.html`, `css/layout.css`, `js/api.js` & `js/app.js`):** בעת פתיחת האפליקציה מוצג כרטיס פתיחה אישי עם שתי תמונות הפולארויד העגולות שלכם חופפות במרכז, מסגרות בצבע האישי של כל אחד, אנימציית נשימה עדינה ופס טעינה דקיק (`#auth-loader`). כדי שהתמונות יופיעו מיד עוד לפני אימות Google/Supabase, המערכת שומרת ברקע עותק מוקטן (`144×144`) של התמונות והצבעים ב-`localStorage` (`our_home_splash_cache_v1`), ובמכשיר חדש מציגה את האותיות **`ת`** ו-**`מ`** בצבעים האישיים.
* **רענון ידני נייטיב — Pull-to-Refresh וכפתור כותרת (`index.html`, `css/layout.css` & `js/app.js`):** במצב PWA באייפון קיימות שתי דרכים נוחות לרענון יזום דרך פונקציית `manualRefresh()` מאוחדת: (1) משיכה קלה למטה מראש העמוד המציגה קפסולת רענון צפה (`#ptr-indicator`) עם נעילת זווית שאינה מפריעה ל-Swipe האופקי בין הטאבים ואינה מזיזה את `#app-shell`; (2) אייקון רענון (`#refresh-btn`) ליד הפעמון בכותרת העליונה לשימוש מכל נקודה בדף ובמחשב. הרענון מזרים תחילה את תור ה-Outbox אם יש פריטים ממתינים, מושך נתונים ותמונות טריים במקביל, שומר Snapshot ומרנדר תוך שמירת מיקום הגלילה.
* **ניווט קרוסלה חי בהחלקה (`Swipe Carousel`):** מעבר חלק בין 6 הטאבים הראשיים באמצעות גרירה אופקית 1:1 עם האצבע באייפון (או במשטח המגע במחשב) המבוססת על `CSS Scroll-Snap`, עם סנכרון ומרכוז אופקי אוטומטי של סרגל הטאבים העליון.
* **התאמה אישית, פולארוידים נקיים וצבעים מסונכרנים (`allowed_users.color` & `openPolaroidModal`):** כרטיסי הפולארויד מוצגים בצורה נקייה (תמונה, שם, אימוג'י מצב רוח וסכום הוצאות). לחיצה על תמונת הפולארויד פותחת חלונית מוגדלת (`openPolaroidModal`) הכוללת כפתור **`📸 החלפת תמונה`** (עם עדכון חי של התצוגה המקדימה) ובחירת **צבע אישי** מתוך פלטת המערכת. הצבע משפיע בזמן אמת על הכותרת, שורת המצב באייפון (`theme-color` ורקע `html`/`body`) והכפתורים הראשיים של המשתמש המחובר, וכן צובע שורות הוצאות (לפי המשלם), משימות וחשבונות (לפי האחראי) ופתקי ממו (לפי הכותב).
* **סקירה חודשית נקייה, 2 קוביות KPI לחיצות, גרף טבעת אינטראקטיבי ומגמת 6 חודשים (`overviewView.js` & `modal.js`):** כרטיסי הפולארויד מציגים את סך ההוצאות שיצאו מכיסו של כל אחד מבני הזוג בחודש הנוכחי (או בטיול כולו במרחב טיול), כולל שיוך מדויק של החלק היחסי מתוך הוצאות מקוזזות (`paid_by = 'both'`). הכרטיס המרכזי מציג פעם אחת וברור את השורה התחתונה של מי חייב למי וכמה, ומתחתיו 2 קוביות מדדים לחיצות (**`🛒 ברשימת הקניות`** ו-**`📋 משימות וחשבונות`**) המעבירות ישירות לטאב המתאים (ללא כפילויות מיותרות, כאשר התראות דחופות מרוכזות בפעמון העליון). מתחת למדדים מופיע **כרטיס גרפים מאוחד** עם בורר חודשים (`‹` / `›` מבוססי SVG) ומתג מצבים היושבים בשורה אחת גם במובייל:
  * **מצב `🍩 חודש` (ברירת מחדל):** גרף טבעת (SVG נקי ללא ספריות חיצוניות) עם הסכום החודשי המלא במרכז (כולל מחזורים סגורים, הוצאות מקוזזות ושוברים/קרדיטים) ומקרא אינטראקטיבי עם אחוזים. לחיצה על כפתור **`↗`** במקרא פותחת **חלונית פירוט הוצאות** (`openCategoryExpensesModal`) המציגה את סך הקטגוריה, חלוקה לפי משלם (כולל צ'יפים ל-`🤝 מקוזז` ו-`🎟️ שובר / קרדיט`), תגית `🔒 ארכיון` להוצאות ממחזורים סגורים, וכפתור עריכה ישירה.
  * **מצב `📊 6 חודשים`:** גרף עמודות להשוואת 6 החודשים האחרונים עם קו ממוצע מקווקו, אינדיקציית אחוז פער מול הממוצע, ופס צ'יפי קטגוריות נגלל אופקית במובייל (`flex-wrap: nowrap`).
  * **סינכרון דו-כיווני ושחרור פילטר:** לחיצה על פלח או שורת קטגוריה בטבעת או על צ'יפ ב-6 החודשים שומרת את הפילטר (`selectedCategoryFilter`) במעבר בין שני המצבים; לחיצה על שטח ריק בתוך כרטיס הגרף מאפסת את הפילטר חזרה ל-`הכל`.
* **חלונות קופצים מותאמי מובייל, נעילת גלילת רקע ונגישות מקלדת ב-iOS (`modal.js` & `css/views.css`):** פתיחת כל מודאל באפליקציה נועלת את גלילת המסך האחורי באמצעות `position: fixed` ושמירת מיקום הגלילה (`lockedScrollY`) למניעת Scroll Chaining ב-iOS Safari, ובסגירה מחזירה במדויק לאותה נקודה. לחיצה על הרקע הכהה מחוץ לכרטיס המודאל (`e.target === modalEl`) סוגרת אותו, ונגיעה בכל שטח שאינו שדה טקסט בתוך המודאל סוגרת אוטומטית את המקלדת באייפון (`onpointerdown` + `blur` גלובלי ב-`openModal`).
* **אינדיקטור קונפליקט ועדכון בזמן אמת במודאלי עריכה (`modal.js`, `app.js` & `css/components.css`):** בעת פתיחת עריכה של הוצאה (`openExpenseModal`) או משימה/חשבון (`openTaskBillModal`), המערכת שומרת טביעת אצבע של הרשומה (`activeEditTarget` + `getEditFingerprint`). אם הצד השני עורך או מוחק את אותה רשומה בזמן שהחלון פתוח, מופיע בראש המודאל באנר התראה עדין (`.rt-conflict-banner`) **מבלי לדרוס את השדות שהוקלדו**, עם כפתור **`🔄 טען גרסה עדכנית`** (במקרה של עדכון) או הודעת מחיקה ואפשרות סגירה (במקרה של מחיקה).
* **הפרדת מרחבים כלכליים וקטגוריות דינאמיות פר-מרחב (`spaces.categories`):** ניהול מאזן עצמאי ורשימת קטגוריות עצמאית לבית השוטף ולכל טיול (פעיל או בארכיון). מרחב הבית מקבל תבנית ביתית (`DEFAULT_HOME_CATEGORIES`) וכל טיול חדש מקבל תבנית טיולים (`DEFAULT_TRIP_CATEGORIES`), כאשר ניתן להוסיף קטגוריות חדשות (שם + בחירת אימוג'י) או להסיר קטגוריות ישירות מתוך רשת הקטגוריות בטופס ההוצאה (`+ חדשה` / `⚙️ עריכה`) מבלי לפגוע בהיסטוריית הוצאות קיימת.
* **ניהול כספים, תצוגת חלק אישי בשורות הוצאה, 4 אפשרויות משלם, חיפוש וסינון חי, כרטיס הוצאות פתוחות מתקפל וארכיון נפתח (`expenses` & `settlement_periods`):**
  * **תצוגת חלק אישי בשורות הוצאה (`getMyExpenseShare`):** בכל שורת הוצאה (בטאב כספים + ארכיון, בהוצאות אחרונות בסקירה ובחלונית פירוט הקטגוריה) מוצג במודגש **החלק האישי של המשתמש המחובר** (למשל `₪45.00`) ומתחתיו באפור קטן הסכום המלא (`מתוך ₪90.00`), יחד עם תווית מותאמת (`חלקך 50%` / `עליך (100%)` / `לא עליך`). בהוצאות שובר/קרדיט (`credit`) מוצג מלוא סכום השובר.
  * **טופס הוצאה מותאם מובייל (`modal.js`):** אייקון קטגוריה אחד הנפתח לרשת בחירה דינאמית פר-מרחב (כולל הוספה ומחיקה במקום) ומתעדכן אוטומטית לפי שם הקטגוריה או מילות מפתח בהקלדה, תאריך כצ'יפ קומפקטי (`📅 היום`), בחירת משלם בגריד 2×2 עם תמונות הפולארויד + **`🤝 שנינו (מקוזז)`** (להוצאות קבועות כמו שכ״ד וועד בית שכבר קוזזו בהוראת קבע — נספרות בסה״כ, בקטגוריות ובחלק האישי עם סליידר חלוקה פעיל, אך **ללא השפעה על המאזן הזוגי**) + **`🎟️ שובר / קרדיט`** (לתיעוד וולט, BuyMe ומתנות **ללא השפעה על המאזן** ועם הסתרת סליידר החלוקה), ו**סליידר חלוקה זוגי** צבעוני (קפיצות של `5%`, קיצור `50/50`, לחיצה על פרצופי הקצה ל-`100%` ולחיצה על הסכומים להזנת סכום מדויק בש״ח).
  * **פאנל חיפוש וסינון חי מתקפל (`moneyView.js`):** כפתור **`🔍 חיפוש וסינון`** בכרטיס המאזן (המתעדכן ל-`🔍 סינון פעיל` כשיש פילטר פעיל) הפותח שורת חיפוש חיה לפי תיאור, קטגוריה, משלם או סכום (כולל החלק האישי), צ'יפים מהירים לבחירת משלם (`הכל` / `תומר` / `מיטב` / `🤝 מקוזז` / `🎟️ שובר`) ובורר קטגוריה המותאם אוטומטית לקטגוריות המרחב. הסינון מעדכן את הרשימות בלי לאבד פוקוס בהקלדה, מסנן ופותח אוטומטית גם את כרטיס ההוצאות הפתוחות וגם את ארכיון המחזורים הסגורים, ומציג פס סיכום עם כמות התוצאות והסה״כ שלהן בש״ח.
  * **כרטיס הוצאות פתוחות מתקפל (`moneyView.js`):** כרטיס ההוצאות הפתוחות כולל כותרת לחיצה עם חץ קיפול, סה״כ המחזור ובועת כמות בצד — מאפשר לקפל רשימת הוצאות ארוכה לגישה מהירה לארכיון למטה, ונפתח אוטומטית בעת הפעלת חיפוש או סינון.
  * **ארכיון מחזורים סגורים עם נעילה רכה (`moneyView.js` & `modal.js`):** כל מחזור סגור מוצג כאקורדיון נפתח המציג את ההוצאות ההיסטוריות **ללא כפתור מחיקה**. בעריכת הוצאה מהארכיון, תיאור, קטגוריה ותאריך פתוחים תמיד לעריכה, בעוד הסכום, המטבע, המשלם והסליידר נעולים כברירת מחדל ונפתחים רק בלחיצה מודעת על **"🔓 עריכת סכום בכל זאת"**.
* **לוח קניות ממוגנט (`shopping_items` & `frequent_products`):** ניהול קניות ב**כרטיסי מחלקות נפרדים ומתקפלים** (עם אייקון, מונה וחץ קיפול ליד שם המחלקה), **זיהוי מחלקה אוטומטי בהקלדה** בטופס הוספה רספונסיבי למובייל, סימון והוספה אופטימיים גם באופליין (`0ms` עם תגית `⏳ ממתין לסנכרון`), העברה אוטומטית של מוצרים שסומנו למגירה מתקפלת בתחתית המסך (**"✓ כבר בעגלה"**), כפתור **"בחר הכל ✓" / "בטל בחירת הכל"** בבקשת SQL אחת (`.in()`), מנגנון נעילה למניעת דריסות בזמן לחיצות מהירות, סרגל מוצרים קבועים עם חיווי `✓` ומניעת כפילות, וגשר אוטומטי להזנת הוצאה בסיום הקנייה.
* **משימות וחשבונות חוזרים (`tasks_and_bills`):** ניהול משימות וחשבונות (חד-פעמי, שבועי, חודשי ודו-חודשי) ב**כרטיסים מתקפלים** (בסגנון מחלקות הקניות, עם בועת מונה וחיווי איחור בחשבונות), **תמונות פרצוף (Avatars)** לכל אחראי בשורות ובפילטר (כולל שני פרצופים חופפים ל"שנינו"), **מגירת `✓ הושלמו` מתקפלת** בתחתית כרטיס המשימות (בדומה ל"כבר בעגלה" בקניות), **עריכה ישירה** (הנתמכת גם באופליין דרך ה-Outbox עם תגית `⏳ ממתין לסנכרון`) עם התאמות מקלדת ל-iOS (`inputmode="decimal"`, `enterkeyhint="done"`), **סימון אופטימי מיידי (`0ms`)** עם נעילת Realtime (`pendingTaskLocks`) גם למשימות וגם לחשבונות — באמצעות עיגול סימון מהיר (`○`) בחשבון לסימון "שולם" ללא פתיחת הוצאה, או כפתור **`רשום הוצאה`** הפותח את טופס ההוצאה (עם פתיחה אוטומטית על `🤝 שנינו (מקוזז)` לחשבונות "שנינו" וזיהוי אוטומטי של קטגוריית `שכירות`) ומקדם את תאריך החשבון אופטימית מיד לאחר השמירה. בעת קידום משימה או חשבון חוזר קופץ **Toast עם כפתור `ביטול ↩️` ל-5 שניות** המאפשר להחזיר את התאריך הקודם בלחיצה אחת (אונליין ואופליין).
* **לוח הפתעות ופתקי ממו (`memos_and_upgrades`):** תקשורת הדדית והודעות שדרוג מערכת עם תנאי שחרור חכמים (מיידי, תאריך יעד, או ברגע שהמאזן בבית מתאפס ל-`₪0`) ומנגנון השתקה.
* **תמיכת אופליין מלאה, Service Worker ותור סנכרון (`sw.js` & `js/offline.js`):** טעינת שלד האפליקציה והנכסים הסטטיים ללא קליטה דרך `sw.js` (ללא יירוט בקשות Supabase / Google / Fonts), שמירת צילום מצב מקומי (`Snapshot`) ב-`localStorage` להצגת כלל הנתונים באופליין, פס חיווי מצב רשת (`#offline-banner`), ותור Outbox אוטומטי השומר **הוספה וסימון של מוצרי קניות, סימון ועריכה של משימות/חשבונות, והוצאות חדשות** בזמן ניתוק ומסנכרן אותם עם חזרת החיבור. פריטים שממתינים לסנכרון (הוצאות, קניות, משימות וחשבונות) מוצגים עם תגית **`⏳ ממתין לסנכרון`** ומסגרת `is-pending-sync`; הוצאות ומוצרי קניות שנוספו באופליין ניתנים להסרה ישירה מתור הסנכרון (`removePendingExpense` / `removePendingShopItem`) לפני חזרת הקליטה.
* **הגנה כפולה ממחיקה בטעות (`app.js` & `modal.js`):** כל פעולות המחיקה באפליקציה (הוצאות, משימות, חשבונות, קניות, מוצרים קבועים ופתקים) מוגנות בשתי שכבות: (1) לחיצה ראשונה על **"מחיקה"** (או **"ביטול"** בהוצאת אופליין בתור) הופכת את הכפתור ל-**`בטוח?`** באדום ל-3.2 שניות (לחיצה בכל מקום אחר מבטלת); (2) לאחר אישור, השורה מוסרת מיידית מהמסך ונפתח Toast למשך 4.5 שניות עם כפתור **`ביטול ↩️`**. המחיקה ב-Supabase מתבצעת רק בסיום הספירה (או מיד בעת מחיקה נוספת / יציאה מהדף), עם נעילת Realtime (`pendingDeleteLocks`), עדכון ה-Snapshot המקומי ושחזור אוטומטי במקרה של כשל רשת. בהוצאה או מוצר קניות שטרם סונכרנו (`pending_exp_*` / `pending_shop_*`), האישור מסיר אותם מיד מהמסך ומתור ה-Outbox.
* **ביצועים, טעינה ממוקדת בפעולות מקומיות (`syncTables`) וב-Realtime, וטיפול שגיאות לא-חוסם:** הפרדת טעינת תמונות הפולארויד (`refreshAvatarUrls`) מטעינת הטבלאות (`loadAllData`), מניעת טעינה כפולה בעליית האפליקציה (`bootstrap()` מסנכרנת קודם את ה-Outbox ורק אז טוענת פעם אחת), שימוש בפונקציית **`syncTables(tables)`** לכל הפעולות המקומיות (`handleAction`, `shop-add-form` ו-`checkPendingPopups`) כך שנשלפת רק הטבלה שהשתנתה ומרונדרות רק התצוגות התלויות בה (בעוד `loadAllData()` שמורה רק ל-`bootstrap`, `manualRefresh` ואירוע `online`), סנכרון Realtime ממוקד לפי `payload.table` עם **Debounce (`300ms`)**, נעילות ממוקדות לפי טבלה, רינדור סלקטיבי (`renderForTables`) תוך שמירת מיקום הגלילה ובדיקת קונפליקט עריכה פעילה (`checkActiveEditConflict`), והתראות שגיאה עדינות (`showToast`) במקום חלונות `alert()` חוסמים במובייל.
* **זמינות רציפה ללא השהיה (`GitHub Actions`):** משימת Cron אוטומטית הדוגמת את מסד הנתונים אחת ל-3 ימים ומונעת מפרויקט ה-Supabase להיכנס למצב שינה.

### תרשים זרימת מידע (System Data Flow)

```mermaid
flowchart LR
    subgraph Client ["דפדפן / אייפון PWA (GitHub Pages)"]
        UI["שכבת תצוגה + קרוסלת Swipe + PTR<br/>js/ui/*.js + css/*.css"]
        State["זיכרון מקומי + צבעים + קטגוריות<br/>js/state.js"]
        Offline["אופליין, Snapshot, Outbox ו-Splash Cache<br/>sw.js + js/offline.js + localStorage"]
        API["שכבת תקשורת<br/>js/api.js (Optimistic UI & Targeted Load)"]
        Auth["אימות וחיבור<br/>js/supabaseClient.js"]
    end

    subgraph Automation ["GitHub Actions (CI/CD & Keep-Alive)"]
        Cron["keep-supabase-alive.yml<br/>Ping כל 3 ימים (Cron)"]
    end

    subgraph Cloud ["ענן Supabase"]
        OAuth["Google OAuth +<br/>Trigger בדיקת מייל"]
        DB[("PostgreSQL DB<br/>8 טבלאות + RLS")]
        Storage[("Storage Bucket<br/>avatars (פרטי)")]
        RT["Realtime Engine<br/>WebSockets"]
    end

    Auth <-->|"OAuth Token + Whitelist"| OAuth
    UI <-->|"קריאה / רינדור ממוקד"| State
    UI -->|"פעולות משתמש (syncTables) + רענון ידני"| API
    API <-->|"שמירת Snapshot / תור אופליין / תמונות פתיחה"| Offline
    API -->|"SQL Queries + .select() Verification"| DB
    API <-->|"Signed URLs (בכניסה/העלאה/רענון)"| Storage
    DB -->|"שידור שינויים חיים (payload.table)"| RT
    RT -->|"Debounce 300ms + loadTables (ממוקד)"| API
    Cron -->|"GET /rest/v1/spaces"| DB
```

## 2. מפת קבצי הפרויקט ולוגיקה פנימית (Frontend & Automation)

הפרויקט בנוי ללא כלי Build חיצוניים (Vanilla ES6 Modules + CSS Variables), כך שכל קובץ אחראי על תחום יחיד וניתן לעריכה מבודדת.

### א. קבצי שורש, נכסים ואוטומציה (Root, Assets & Workflows)

| נתיב הקובץ | תפקיד במערכת | לוגיקה מרכזית ואופן פעולה |
| --- | --- | --- |
| **`index.html`** | שלד האפליקציה (Entry HTML) | טוען את גופן `Assistant` מ-Google Fonts, מקשר לאייקוני PNG/SVG ול-`manifest.json`, כולל תגיות PWA מלאות ל-iOS (`viewport-fit=cover`, `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style="black-translucent"`), ומכיל את מסך הפתיחה הזוגי (`#auth-screen`, `#auth-avatar-tomer`, `#auth-avatar-meitav`, `#auth-loader`), מעטפת האפליקציה (`#app-shell`, קפסולת ה-Pull-to-Refresh `#ptr-indicator`, `#offline-banner` וכפתור הרענון `#refresh-btn` ליד הפעמון), המודאל (`#modal`), `#photo-file` ו-`#toast`. |
| **`sw.js`** | Service Worker לתמיכת אופליין | מנהל מטמון נכסים סטטיים (`CACHE_NAME` מתעדכן בגרסה בכל שינוי נכסים), מנקה גרסאות מטמון ישנות ב-`activate`, עובד במדיניות `Network-First` לניווט (`index.html`) ו-`Stale-While-Revalidate` לקבצי מקור סטטיים, ונמנע לחלוטין מיירוט בקשות חיצוניות (Supabase / Google / Fonts). |
| **`manifest.json`** | קובץ מנשר PWA | מגדיר `display: "standalone"`, כיוון `dir: "rtl"`, שפה `he`, אייקונים (`icon-512.png`) וצבעי נושא ורקע כהים (`background_color` ו-`theme_color` על `#2E5A44`) כדי שהוספה למסך הבית באייפון (דרך Safari) תיפתח כאפליקציה עצמאית עם שורת מצב כהה ונקייה. |
| **`images/icon.svg`** | אייקון וקטורי לדפדפנים | גרפיקה וקטורית של נוף השקיעה עבור לשוניות הדפדפן. |
| **`images/apple-touch-icon.png`** | אייקון מסך הבית באייפון | קובץ PNG אטום בגודל `180x180` פיקסלים עבור `apple-touch-icon` של iOS Safari. |
| **`images/icon-512.png`** | אייקון PWA ברזולוציה גבוהה | קובץ PNG בגודל `512x512` פיקסלים עבור מניפסט ה-PWA והתקנות מסך בית. |
| **`.github/workflows/keep-supabase-alive.yml`** | אוטומציית מניעת השהיית שרת | קובץ GitHub Action המופעל אוטומטית כל 3 ימים (`cron: '0 9 */3 * *'`) וגם ידנית (`workflow_dispatch`). שולח בקשת `GET` מאומתת באמצעות `SUPABASE_URL` ו-`SUPABASE_PUBLISHABLE_KEY` אל `/rest/v1/spaces?select=id&limit=1`. |
| **`README.md`** | מסמך אפיון ותיעוד | מסמך זה — מרכז את כלל הלוגיקה ההנדסית, מבנה הקבצים, תרשימי ה-DB וחוקי המערכת. |

### ב. שכבת העיצוב (`css/`)

| נתיב הקובץ | תפקיד במערכת | לוגיקה מרכזית ואופן פעולה |
| --- | --- | --- |
| **`css/variables.css`** | משתני עיצוב (Design Tokens) | מגדיר פלטת פשתן חמה, גופן אחיד (`Assistant`) בכל המשתנים (`--font-sans`, `--font-serif`, `--font-hand`), ומשתני צבע אישיים (`--tomer-color/dark/soft/tint` ו-`--meitav-color/dark/soft/tint`) שמתעדכנים דינמית מ-JS. |
| **`css/layout.css`** | פריסת שלד, ניווט וקרוסלה | מגדיר רקע `html, body` בצבע `--theme-main` (עם העברת הרקע הקרמי `--bg-linen` ל-`#app-shell`), כולל כיסוי קבוע ל-Safe Area העליון באייפון (`body::before` בגובה `env(safe-area-inset-top)`) וריווח עליון מותאם ב-`.top-header` (כולל התאמה ייעודית למצב `display-mode: standalone`) וב-`.auth-screen`, מעצב את מסך הפתיחה וההתחברות ("כרטיס ביקור זוגי": `.auth-couple-stage`, `.auth-avatar`, `.auth-loader-bar` ואנימציות `authBreathe` / `authSlide`), כפתור הרענון בכותרת (`#refresh-btn.is-spinning`), קפסולת ה-Pull-to-Refresh הצפה (`.ptr-indicator`, `.is-dragging`, `.is-ready`, `.is-refreshing` ואנימציית `spin360`), באנר האופליין (`.offline-banner`), הכותרת העליונה (`--theme-main`), בורר המרחבים (`.spaces-bar`), סרגל 6 הטאבים עם גלילה חלקה (`.main-tabs`), ואת מסילת הקרוסלה האופקית (`.wrap.main-content` עם `scroll-snap-type: x mandatory` והגבלת גובה לטאבים שאינם פעילים). |
| **`css/components.css`** | רכיבי UI רב-פעמיים | מעצב כרטיסים, כפתורים, תגיות, כרטיסי הפולארויד ובוחר הצבעים (`.color-picker-row`, `.color-dot`), רכיבי מסך ההוצאה הקומפקטי (`.sw-cat-btn`, `.sw-cat-grid`, `.sw-cat-manage-btn`, `.sw-cat-add-box`, `.sw-emoji-row`, `.sw-date-chip`, `.sw-payer-grid`, `.sw-payer-credit`, `.sw-credit-note`, `.sw-split-card`, `.sw-range`, `.sw-sticky-actions`, `.sw-archive-banner`, `.is-locked-field`, `.is-locked-block`), באנר התראת קונפליקט/עדכון בזמן אמת במודאלי עריכה (`.rt-conflict-banner`, `.rt-conflict-banner.is-deleted`, `.rt-conflict-actions`), מצב אישור מחיקה (`.is-confirm-del`) ו-Toast עם כפתור שחזור (`.toast.has-action`, `.toast-undo-btn`), ומניעת זום אוטומטי ב-iOS (`font-size: 16px !important`). |
| **`css/views.css`** | עיצוב ייעודי לטאבים | מעצב 2 קוביות KPI לחיצות בסקירה (`.stats-grid-2`, `.stat-box-btn`), תמונת פולארויד לחיצה וחלונית הגדלה (`.polaroid-frame-btn`, `.polaroid-modal-wrap`, `.polaroid-modal-photo`, `.polaroid-modal-colors`), כרטיס הגרפים המאוחד בסקירה עם בורר חודשים ומתג מצבים בשורה אחת במובייל (`.cat-card-head`, `.chart-head-controls`, `.chart-mode-switch`, `.month-nav`), גרף הטבעת החודשי והמקרא (`.donut-layout`, `.donut-svg`, `.donut-legend-item`, `.donut-detail-btn`), גרף מגמת 6 החודשים עם פס צ'יפים נגלל אופקית במובייל וקו ממוצע (`.trend-chips`, `.trend-bars-stage`, `.trend-avg-line`, `.trend-readout`), נעילת גלילת רקע במודלים (`html.modal-open`, `body.modal-open`, `overscroll-behavior: contain`), חלונית פירוט הוצאות לקטגוריה (`.cat-modal-summary`, `.cat-payer-chip`, `.cat-archive-pill`), פאנל חיפוש וסינון מתקפל בטאב כספים (`.money-filter-toggle`, `.money-filter-card`, `.money-search-input`, `.money-pill`, `.money-filter-summary`), כרטיס הוצאות פתוחות מתקפל (`.money-open-card`, `.money-open-toggle`, `.money-open-chevron`, `.money-open-count`), תצוגת חלק אישי וסכום כולל בשורות הוצאה (`.expense-my-share`, `.expense-total-sub`), עיצוב פריטים בהמתנה לסנכרון (`.is-pending-sync`), גריד 2×2 למשלמים ועיצוב `paid-by-both` (`.sw-payer-grid-4`, `.role-both`), אקורדיון ארכיון מחזורים סגורים (`.archive-accordion`), טופס קניות רספונסיבי (`.shop-add-form`), כרטיסי מחלקות מתקפלים (`.shop-dept-card`), מגירת **"כבר בעגלה"** (`.shop-cart-card`), כרטיסים מתקפלים לחשבונות ולמשימות עם פרצופים, פרצופים חופפים ל"שנינו" ומגירת **"✓ הושלמו"** (`.tasks-cols`, `.task-section-card`, `.task-avatar`, `.task-avatar-stack`, `.bill-end-top`, `.seg-filter-avatar`, `.tasks-done-drawer`), וצביעה אישית של שורות הוצאות, משימות ופתקי ממו. |

### ג. שכבת הליבה והנתונים (`js/`)

| נתיב הקובץ | תפקיד במערכת | לוגיקה מרכזית ואופן פעולה |
| --- | --- | --- |
| **`js/config.js`** | הגדרות וקבועים | מחזיק את `SUPABASE_CONFIG`, מילון המטבעות (`CURRENCIES`), תבניות הקטגוריות לבית (`DEFAULT_HOME_CATEGORIES`) ולטיולים (`DEFAULT_TRIP_CATEGORIES`), רשימת אימוג'ים לבחירה (`CATEGORY_EMOJI_CHOICES`) ו-7 מחלקות הסופר (`SHOP_DEPARTMENTS`). |
| **`js/supabaseClient.js`** | לקוח Supabase ואימות | מאתחל את חיבור ה-SDK, מנהל התחברות `signInWithGoogle()`, ואימות הרשאות דרך `verifyHouseholdUser()` מול `allowed_users`. |
| **`js/state.js`** | ניהול מצב, צבעים וקטגוריות (State) | מחזיק את `USER_COLOR_PALETTE` (8 צבעים קריאים), אובייקט `state` מרכזי (כולל `userColors`), מיפוי שמות `personName()`, חישוב חלק אישי בהוצאה `getMyExpenseShare()`, פונקציות עזר לקטגוריות דינאמיות (`getSpaceCategories`, `getCategoryIcon`, `getAllUsedCategories`), ופונקציית `applyUserColors()` המעדכנת את משתני ה-CSS הגלובליים. |
| **`js/utils.js`** | חישובים מתמטיים ועזרים | כולל את מנוע חישוב החוב (`calcNetTomer` המדלג על הוצאות `'both'` ו-`'credit'`, ו-`getDebtSummary`), מחולל ההתראות (`buildReminders`), חישובי תאריכים חוזרים (`addDays`, `addMonths`), ייצוא CSV (`UTF-8 BOM` עם סימון ברור להוצאות מקוזזות ושובר/קרדיט), ודחיסת תמונות פולארויד (`compressImageFile`). |
| **`js/offline.js`** | ניהול אופליין, Snapshot ותור Outbox | מנהל את רישום ה-Service Worker (`registerServiceWorker`), זיהוי מצב רשת (`isOnline`), שמירה/טעינה/ניקוי של צילום מצב מקומי ב-`localStorage` (`our_home_snapshot_v1`), ניהול תור Outbox (`our_home_outbox_v1`) עבור: סימוני קניות (`enqueueShopToggle` כולל עדכון ישיר למוצרי `pending_shop_*`), הוספת מוצרי קניות (`enqueuePendingShopItem` + `removePendingShopItem`), סימון ועריכת משימות וחשבונות (`enqueueTaskUpdate`), והוצאות חדשות (`enqueuePendingExpense` + `removePendingExpense`), הזרמת התור לשרת (`flushOutbox`) ורינדור פס החיווי העליון (`renderOfflineBanner`). |
| **`js/api.js`** | שכבת תקשורת מול הענן | מנהל טעינה ממוקדת לפי טבלה באמצעות `TABLE_LOADERS` ו-`loadTables(tableNames)` (כולל שמירת Snapshot בסיום, כאשר `loadAllData()` טוענת את כולן במקביל ללא קריאה חוזרת ל-Storage), טוען תמונות פולארויד במקביל דרך `refreshAvatarUrls()` ושומר ברקע עותק מוקטן (`144×144`) של התמונות והצבעים במטמון הפתיחה (`our_home_splash_cache_v1` דרך `getSplashCache` ו-`cacheSplashAvatar`), מנהל CRUD (כולל ניתוב `saveExpense`, `addShoppingItem` ו-`saveTaskOrBill` לתור האופליין כשאין קליטה ו-`updateSpaceCategories` לשמירת קטגוריות דינאמיות למרחב) וערוץ `Realtime` המעביר את `payload.table` ל-callback, ומממש עדכון אופטימי לקניות (`toggleShoppingItemOptimistic` עם תמיכת Outbox וסימון `_pendingSync`, ו-`toggleAllShoppingItemsOptimistic` בבקשת `.in()` אחת), לצבעים (`updateUserColorOptimistic`) ולמשימות וחשבונות (`toggleTaskOptimistic` כולל קידום `weekly` / `monthly` / `bimonthly`, תמיכת Outbox, סימון `_pendingSync`, ו-**Toast עם כפתור `ביטול ↩️` לשחזור מיידי של תאריך היעד** אונליין ואופליין) עם נעילות `pendingShopLocks`, `pendingColorLocks`, `pendingTaskLocks` ו-`pendingDeleteLocks`, והעברת שגיאות דרך callback לא-חוסם (`onError`). |
| **`js/app.js`** | בקר ראשי (Controller) | נקודת הכניסה (`bootstrap`): רושמת את `sw.js`, מזריקה מיד ב-`0ms` את תמונות הפולארויד והצבעים השמורים למסך הפתיחה (`hydrateAuthScreen` + `setAuthLoadingUI`), מאמתת גישה (עם נפילה ל-Snapshot מקומי כשאין קליטה), מסנכרנת את תור ה-Outbox דרך `getOutboxHandlers()` לפני טעינה יחידה במקביל של נתונים ותמונות (`loadAllData` + `refreshAvatarUrls`), מרנדרת את 6 התצוגות על מסילת הקרוסלה תוך סנכרון `html`/`body` ו-`meta[name="theme-color"]` לצבע האישי (`renderApp`), מאתחלת את ה-Swipe וה-Pull-to-Refresh (`setupCarouselSwipe`, `setupPullToRefresh`), מנהלת את הרענון הידני (`manualRefresh` המופעל גם מכפתור `manual-refresh` וגם ממשיכה למטה), מנהלת טעינה ורינדור ממוקדים לכל הפעולות המקומיות דרך **`syncTables(tables)`** (שולפת רק טבלאות שהשתנו, שומרת Snapshot ומרנדרת סלקטיבית), מאזינה לאירועי `offline` / `online` לסנכרון אוטומטי, מנהלת את `scrollTrackToTab()`, `syncTabBarUI()`, `syncBellCount()`, `renderShopPreserveScroll()`, `renderTasksPreserveScroll()` ו-`renderAppPreserveScroll()`, מנהלת את ההגנה הכפולה ממחיקה (`armDeleteBtn`, `scheduleDeleteWithUndo` כולל הסרת `pending_exp_*` ו-`pending_shop_*` מה-Outbox, `undoPendingDelete`, `commitPendingDelete`), מנתבת לחיצות (`handleAction`), ומתזמנת רענוני Realtime ממוקדים לפי טבלה (`scheduleRealtimeSync(tableName)` + `renderForTables(tables)` + `modal.checkActiveEditConflict(tablesToSync)`). |

### ד. שכבת התצוגות (`js/ui/`)

| נתיב הקובץ | תפקיד במערכת | לוגיקה מרכזית ואופן פעולה |
| --- | --- | --- |
| **`js/ui/modal.js`** | מנהל חלונות קופצים וטפסים | מנהל את כלל המודאלים ובועות ההתראה (`showToast`, `showUndoToast`), כולל נעילת גלילת רקע מלאה ב-iOS Safari (`lockBodyScroll` / `unlockBodyScroll` עם שמירת `lockedScrollY`), סגירה בלחיצה על הרקע מחוץ לכרטיס (`ensureBackdropClose`), וסגירת מקלדת גלובלית בנגיעה מחוץ לשדות טקסט (`onpointerdown` + `blur` ב-`openModal`), מנגנון זיהוי קונפליקט/עדכון בזמן אמת במודאלי עריכה (`activeEditTarget`, `getEditFingerprint`, `renderConflictBanner`, `checkActiveEditConflict` עם כפתור `🔄 טען גרסה עדכנית` וחיווי מחיקה ברקע), `openPolaroidModal` (הגדלת תמונת הפולארויד + החלפת תמונה ובחירת צבע אישי), `openCategoryExpensesModal` (עם חישוב חלקים מתוך הוצאות מקוזזות, צ'יפים ל-`🤝 מקוזז` ו-`🎟️ שובר / קרדיט`, תצוגת חלק אישי + סה״כ, תגית `🔒 ארכיון` ועריכה ישירה), `openTaskBillModal` (כולל `inputmode="decimal"`, `enterkeyhint="done"` ומעקב קונפליקט), `openTripModal`, ו-`openExpenseModal`: רשת קטגוריות דינאמית פר-מרחב עם `+ חדשה` ו-`⚙️ עריכה`, זיהוי אוטומטי לפי שמות הקטגוריות ומילות מפתח (`CATEGORY_KEYWORDS`), תאריך כצ'יפ, גריד 2×2 ל-4 משלמים (`תומר`, `מיטב`, `🤝 שנינו (מקוזז)`, `🎟️ שובר`), סליידר חלוקה זוגי, מעקב קונפליקט ומצב **נעילה רכה** לארכיון. |
| **`js/ui/overviewView.js`** | טאב **סקירה** | מרנדר את שני כרטיסי הפולארויד הנקיים (לחיצה על התמונה פותחת `openPolaroidModal`) המציגים את סך ההוצאה האישית של כל אחד בחודש הנוכחי או בטיול (`calcPaidByRole` הכולל גם את החלק היחסי מתוך הוצאות מקוזזות), כרטיס מאזן ראשי נקי, 2 קוביות KPI לחיצות (`🛒 ברשימת הקניות` ו-`📋 משימות וחשבונות` המעבירות ישירות לטאב), **כרטיס גרפים מאוחד** עם מתג `🍩 חודש` (גרף טבעת SVG, סכום מרכזי ומקרא אינטראקטיבי עם כפתור `↗` לפתיחת פירוט הקטגוריה) ו-`📊 6 חודשים` (עמודות מגמה עם קו ממוצע מקווקו, פער מול ממוצע וצ'יפי קטגוריות נגללים במובייל), סינכרון דו-כיווני של הפילטר (`selectedCategoryFilter`) ושחרורו בלחיצה על שטח ריק בכרטיס (`chartCardEl.onclick`), וכרטיס הוצאות אחרונות (עם תצוגת חלק אישי + מתוך הסה״כ, תגית `⏳ ממתין לסנכרון` ומסגרת מקווקוות להוצאות אופליין בתור תוך הסתרת כפתור עריכה עד לסנכרון). |
| **`js/ui/moneyView.js`** | טאב **כספים** | מציג מאזן פתוח, כפתורי פעולה וכפתור **`🔍 חיפוש וסינון`** מתקפל, פאנל חיפוש חי ופילטרים לפי משלם (`הכל` / `תומר` / `מיטב` / `🤝 מקוזז` / `🎟️ שובר`) וקטגוריה (הנשאבים דינאמית דרך `getAllUsedCategories`), **כרטיס הוצאות פתוחות מתקפל** (`isOpenExpensesCollapsed`) הנפתח אוטומטית בחיפוש/סינון, שורות הוצאה הצבועות לפי המשלם (`paid-by-tomer` / `paid-by-meitav` / `paid-by-both` / `paid-by-credit`) עם תצוגת החלק האישי במודגש והסכום המלא מתחתיו, תגית `⏳ ממתין לסנכרון` + כפתור **`ביטול`** (במקום עריכה) להוצאות שממתינות בתור האופליין, ו**אקורדיון ארכיון מחזורים סגורים** (`expandedPeriodIds`). |
| **`js/ui/shopView.js`** | טאב **קניות** | מציג טופס הוספה רספונסיבי עם **זיהוי מחלקה אוטומטי בהקלדה** (`DEPARTMENT_KEYWORDS`) ומוצרים קבועים עם חיווי `✓` ומניעת כפילות, מקבץ את הפריטים שנותרו לקנייה ל**כרטיסי מחלקות מתקפלים** (`collapsedDepts`), מציג תגית `⏳ ממתין לסנכרון` ומסגרת `is-pending-sync` למוצרים שנוספו או סומנו באופליין, ומעביר אוטומטית פריטים שסומנו ב-V למגירה מתקפלת בתחתית המסך (**"✓ כבר בעגלה"**). |
| **`js/ui/tasksView.js`** | טאב **משימות וחשבונות** | מציג חשבונות ומשימות בשני **כרטיסים מתקפלים** (`collapsedSections`, עם אייקון, חץ קיפול ובועת כמות המודגשת בעת איחור בחשבונות) ושמירת מיקום גלילה. כל שורה צבועה לפי האחראי (`assigned-tomer`, `assigned-meitav`, `assigned-both`), מציגה **פרצופים (Avatars)** כולל פרצופים חופפים ל"שנינו" (גם בפילטר המשימות העליון), מציגה תגית `⏳ ממתין לסנכרון` ומסגרת `is-pending-sync` לפריטים שסומנו או נערכו באופליין, וכוללת כפתור **`עריכה`** ישיר, עיגול סימון אופטימי מיידי (`○`) גם לחשבונות ("שולם" בלי לרשום הוצאה) וגם למשימות, כפתור **`רשום הוצאה`** בחשבונות, ו**מגירת `✓ הושלמו` מתקפלת** (`isDoneDrawerOpen`) למשימות חד-פעמיות שהושלמו. |
| **`js/ui/tripsView.js`** | טאב **טיולים** | מציג כרטיסיות לכל מרחבי הטיולים (פעילים ובארכיון) עם מעבר מהיר וארכוב. |
| **`js/ui/surprisesView.js`** | טאב **הפתעות ופתקים** | מציג פתקי ממו הצבועים בצבע האישי של מי שכתב אותם (`by-tomer` / `by-meitav`) והודעות שדרוג מובחנות. |

## 3. תרשים ישויות וקשרים בבסיס הנתונים (ERD)

```mermaid
erDiagram
    ALLOWED_USERS {
        TEXT email PK "כתובת Gmail מורשית"
        TEXT role "תפקיד קבוע: 'tomer' | 'meitav'"
        TEXT display_name "שם תצוגה: 'תומר' | 'מיטב'"
        TEXT color "צבע אישי (HEX) מפלטת המערכת"
    }

    SPACES {
        UUID id PK "מזהה מרחב ייחודי"
        TEXT name "שם המרחב (הבית, ונציה, תאילנד...)"
        TEXT icon "אימוג'י מייצג"
        BOOLEAN is_home "TRUE למרחב הבית הראשי בלבד"
        VARCHAR default_currency "מטבע ברירת מחדל: ILS/EUR/THB/GBP/INR"
        JSONB categories "מערך קטגוריות דינאמי [{name, icon}] (NULL = ברירת מחדל)"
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
        TEXT category "שם קטגוריה דינאמי (חופשי ללא CHECK)"
        TEXT paid_by "מי שילם: 'tomer' | 'meitav' | 'both' | 'credit'"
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

## 4. פירוט טבלאות בסיס הנתונים, עמודות, ערכים ותלויות

כל הטבלאות יושבות תחת סכמת `public` ב-PostgreSQL.

### 1. `public.allowed_users` (רשימת מורשים, תפקידים וצבעים אישיים)

* **מטרה:** מיפוי קשיח בין כתובות האימייל של Google לבין הזהויות הלוגיות באפליקציה (`tomer` / `meitav`) ושמירת הצבע האישי של כל אחד.
* **עמודות וערכים:**
  * `email` (`TEXT`, `PRIMARY KEY`): כתובת המייל המורשית (`tomersh22597@gmail.com`, `meitav.97@gmail.com`).
  * `role` (`TEXT`, `NOT NULL`, `CHECK (role IN ('tomer', 'meitav'))`): מזהה התפקיד המשמש בכל שאר הטבלאות.
  * `display_name` (`TEXT`, `NOT NULL`): השם המוצג בממשק (`תומר`, `מיטב`).
  * `color` (`TEXT`, `NOT NULL`, `DEFAULT '#2E5A44'`): קוד צבע HEX מתוך פלטת המערכת (`USER_COLOR_PALETTE`), מסונכרן בזמן אמת דרך `supabase_realtime`.
* **תלויות:** משמשת את פונקציית האבטחה `public.is_household_member()` ואת טריגר החסימה בהרשמה.

### 2. `public.spaces` (מרחבים כלכליים — הבית וטיולים)

* **מטרה:** הפרדת מעגלי ההוצאות ורשימות הקטגוריות בין הבית השוטף לבין חופשות וטיולים.
* **עמודות וערכים:** `id` (`UUID`, PK), `name` (`TEXT`), `icon` (`TEXT`), `is_home` (`BOOLEAN`), `default_currency` (`VARCHAR(3)`), `categories` (`JSONB`, `DEFAULT NULL` — מערך `{ name, icon }`), `is_archived` (`BOOLEAN`), `created_at` (`TIMESTAMPTZ`).
* **תלויות:** טבלת אב עבור `settlement_periods` ו-`expenses` (`ON DELETE CASCADE`).

### 3. `public.settlement_periods` (ארכיון מחזורי התחשבנות)

* **מטרה:** שמירת היסטוריית סגירות חשבון ואיפוסי יתרה מבלי למחוק הוצאות היסטוריות.
* **עמודות וערכים:** `id` (`UUID`, PK), `space_id` (`UUID`, FK), `title` (`TEXT`), `net_amount_ils` (`NUMERIC(10,2)`), `settled_by` (`'tomer' | 'meitav' | 'even'`), `settled_at` (`TIMESTAMPTZ`).

### 4. `public.expenses` (טבלת הליבה של ההוצאות)

* **מטרה:** תיעוד כל ההוצאות בבית ובטיולים, תוך שמירה כפולה של מטבע מקור ושווי בש״ח, תמיכה בקטגוריות דינאמיות, בהוצאות מקוזזות (`both`) ובהוצאות שובר/קרדיט (`credit`) ללא התחשבנות.
* **עמודות וערכים:** `id`, `space_id`, `period_id` (`NULL` = פתוח במאזן), `title`, `category` (`TEXT` חופשי ללא `CHECK`), `paid_by` (`CHECK (paid_by IN ('tomer', 'meitav', 'both', 'credit'))`), `amount_original`, `currency`, `fx_rate`, `amount_ils`, `fx_pending`, `split_tomer_pct` (`0..100`, ערך `0` עבור `'credit'`), `expense_date`, `notes`, `created_at`, `updated_at`.

### 5. `public.shopping_items` ו-`public.frequent_products` (רשימת קניות ומוצרים קבועים)

* **`shopping_items`:** `id`, `title`, `department` (7 מחלקות קבועות), `is_checked`, `added_by`, `created_at`.
* **`frequent_products`:** `id`, `title`, `department`.

### 6. `public.tasks_and_bills` (משימות שוטפות וחשבונות חוזרים)

* **עמודות וערכים:** `id`, `item_type` (`'task' | 'bill'`), `title`, `assigned_to` (`'tomer' | 'meitav' | 'both'`), `due_date`, `recurrence` (`'none' | 'weekly' | 'monthly' | 'bimonthly'`), `estimated_amount_ils`, `is_done`, `created_at`.

### 7. `public.memos_and_upgrades` (לוח הפתעות, פתקי ממו ושדרוגים)

* **עמודות וערכים:** `id`, `kind` (`'memo' | 'upgrade'`), `title`, `body`, `created_by`, `target_user`, `release_condition` (`'immediate' | 'on_date' | 'on_zero_balance'`), `release_date`, `dismissed_popup`, `created_at`.

## 5. מודל האבטחה, הרשאות ו-Storage

1. **חסימה ברמת ההרשמה (Database Trigger):** טריגר `on_auth_user_created_check_whitelist` על `auth.users` חוסם כל התחברות Google שאינה מופיעה ב-`public.allowed_users`.
2. **נעילת שורות (Row Level Security — RLS):**
   * על כל הטבלאות מופעל `ENABLE ROW LEVEL SECURITY` הנשען על `public.is_household_member()`.
   * עבור `public.shopping_items`, `public.allowed_users`, `public.spaces` ו-`public.tasks_and_bills` הפונקציות ב-`js/api.js` מצרפות `.select(...)` לאחר כל `UPDATE` כדי לזהות חסימת RLS שקטה של `0` שורות.
3. **אחסון תמונות פולארויד (`Supabase Storage`):** Bucket פרטי בשם `avatars` (`tomer.jpg`, `meitav.jpg`), גישה דרך Signed URLs לשעה אחת בלבד, הנטענים במקביל בכניסה לאפליקציה, בהעלאת תמונה וברענון ידני (עם שמירת עותק מוקטן לוקאלי ב-`localStorage` להצגה מיידית במסך הפתיחה).

## 6. אלגוריתמים וזרימות עסקיות מרכזיות (Business Logic)

### א. נוסחת חישוב המאזן נטו (`calcNetTomer`)

המערכת מחשבת את היתרה נטו מנקודת המבט של תומר (`netTomer`) על בסיס כל ההוצאות הפתוחות במרחב (`period_id IS NULL`), תוך התעלמות מהוצאות מקוזזות (`paid_by = 'both'`) והוצאות שובר/קרדיט (`paid_by = 'credit'`):

$$
\text{TomerShare}_i = \frac{\text{split\_tomer\_pct}_i}{100} \times \text{amount\_ils}_i
$$

$$
\text{netTomer} = \sum_{i \in \text{OpenExpenses}} \begin{cases} \text{amount\_ils}_i - \text{TomerShare}_i & \text{if } \text{paid\_by}_i = \text{'tomer'} \\ -\text{TomerShare}_i & \text{if } \text{paid\_by}_i = \text{'meitav'} \\ 0 & \text{if } \text{paid\_by}_i \in \{\text{'both'}, \text{'credit'}\} \end{cases}
$$

* **אם** $\text{netTomer} > 0.5$**:** מיטב חייב לתומר סכום של $\text{netTomer}$.
* **אם** $\text{netTomer} < -0.5$**:** תומר חייב למיטב סכום של $|\text{netTomer}|$.
* **אם** $|\text{netTomer}| \le 0.5$**:** המרחב מוגדר כמאוזן על האפס (`₪0`).

### ב. מנגנון הקפצת הפתעות ושדרוגים (`checkPendingPopups`)

בעת טעינת האפליקציה (`bootstrap`), המערכת סורקת פעם אחת (`popupsCheckedOnce`) את `memos_and_upgrades` עבור המשתמש המחובר שטרם הושתקו (`dismissed_popup === false`) לפי התנאים `immediate`, `on_date` או `on_zero_balance` ($|\text{homeNet}| < 0.5$).

### ג. עדכון אופטימי, אצווה (Batch), מחיקה מושהית, Undo לפריטים חוזרים וטעינה ממוקדת (`syncTables` & Realtime)

1. **עדכון מסך מיידי (`0ms`):** לחיצה על שורת מוצר (`toggle-shop`), על **"בחר הכל ✓"** (`toggle-all-shop`), על סימון משימה או חשבון (`toggle-task`), על צבע אישי (`set-user-color`) או על אישור מחיקה (`delete-row`) מעדכנת מיד את ה-`state` ומפעילה רינדור תוך שמירת מיקום הגלילה לפני הפנייה לרשת.
2. **עדכון קבוצתי בבקשה אחת:** פעולת **"בחר הכל ✓"** מסננת רק את הפריטים שטרם עברו לסטטוס היעד ושולחת בקשת `UPDATE ... .in('id', ids)` יחידה ל-Supabase במקום בקשה לכל מוצר.
3. **Undo למשימות וחשבונות חוזרים:** קידום תאריך היעד של משימה או חשבון חוזר (`weekly` / `monthly` / `bimonthly`) מציג `showUndoToast` ל-5 שניות עם כפתור **`ביטול ↩️`**. לחיצה על ביטול משחזרת מיד את `due_date` ו-`is_done` הקודמים ומעדכנת את השרת (או את תור ה-Outbox באופליין).
4. **הגנה כפולה ממחיקה ושחזור (`Undo`):** לחיצה ראשונה דורכת את הכפתור ל-`בטוח?` ל-3.2 שניות; לחיצה שנייה מסירה את הפריט מ-`state` ופותחת `showUndoToast` ל-4.5 שניות. בקשת ה-`DELETE` יוצאת רק בסיום הטיימר (או מיד בעת מחיקה נוספת / מעבר רקע ב-`visibilitychange` ו-`pagehide`) ומעדכנת מיד את ה-Snapshot. לחיצה על **`ביטול ↩️`** משחזרת את הפריט למקומו המדויק ללא פנייה לשרת.
5. **טעינה ורינדור ממוקדים בפעולות מקומיות (`syncTables`) וב-Realtime (`loadTables` + `renderForTables`):**
   * כל הפעולות המקומיות ב-`handleAction` (הוצאות, קניות, משימות/חשבונות, טיולים, פתקים) וב-`shop-add-form` קוראות ל-**`syncTables(tables)`**, השולפת מ-Supabase רק את הטבלה שהשתנתה (במקום את כל 8 הטבלאות), שומרת Snapshot מקומי ומרנדרת רק את התצוגות התלויות תוך שמירת מיקום הגלילה. טעינה מלאה (`loadAllData`) נשמרת אך ורק ל-`bootstrap()`, `manualRefresh()` וחזרה מאופליין (`online`).
   * בסנכרון חי, `scheduleRealtimeSync(tableName)` צובר ב-`pendingRealtimeTables` רק את הטבלאות שהשתנו (`payload.table`) במשך חלון Debounce של `300ms`, מסנן טבלאות שנמצאות תחת נעילה אופטימית (`pendingShopLocks` / `pendingColorLocks` / `pendingTaskLocks` / `pendingDeleteLocks`), שולף דרך `api.loadTables()`, מרנדר סלקטיבית דרך `renderForTables()`, ובודק קונפליקט עריכה פעילה דרך `modal.checkActiveEditConflict(tablesToSync)`.
6. **זיהוי קונפליקט במודאלי עריכה (`checkActiveEditConflict`):** בעריכת הוצאה או משימה/חשבון נשמרת טביעת אצבע (`getEditFingerprint`) של השדות בעת הפתיחה. אם עדכון Realtime שינה או מחק את אותה רשומה ברקע, מוצג בראש המודאל באנר `.rt-conflict-banner` מבלי לדרוס את הטופס הפתוח, עם אפשרות לטעון את הגרסה העדכנית בלחיצה (`🔄 טען גרסה עדכנית`) או להמשיך ולשמור.
7. **אימות, Rollback והתראה לא-חוסמת:** במקרה של כשל רשת או חסימת RLS (`0` שורות שחזרו), המסך משחזר אוטומטית את המצב הקודם ומציג בועת שגיאה עדינה (`showToast(..., true)`) הנעלמת לבד.

### ד. ניווט קרוסלה חי בהחלקה (`CSS Scroll-Snap Carousel`) ו-Pull-to-Refresh

1. **מסילה אופקית אחת:** מיכל `.wrap.main-content` מוגדר כ-Flex אופקי עם `scroll-snap-type: x mandatory`, וכל 6 התצוגות (`#view-overview` עד `#view-surprises`) מרונדרות זו לצד זו ברוחב `100%`.
2. **סנכרון דו-כיווני בזמן אמת:** מאזין `scroll` ב-`setupCarouselSwipe()` מחשב באמצעות `getBoundingClientRect()` (תואם RTL בכל הדפדפנים ו-iOS) איזה טאב קרוב ביותר למרכז המסך, מעדכן את `state.activeTab` וממרכז אופקית את כפתור הטאב הפעיל ב-`.main-tabs`.
3. **מניעת גלילה ריקה:** טאבים שאינם פעילים מקבלים `max-height: 75vh; overflow: hidden` עד שהם נכנסים לפוקוס, כדי שטאב ארוך (כמו כספים) לא ייצור שטח לבן מיותר בתחתית של טאב קצר.
4. **Pull-to-Refresh עם נעילת זווית (`setupPullToRefresh`):** מאזין למגע רק כש-`window.scrollY <= 2` ואין מודאל פתוח (`!body.classList.contains('modal-open')`), משחרר מיד כל תנועה אופקית (`Math.abs(dx) * 1.4 > dy`) כדי לא להפריע ל-Swipe, ומפעיל את `manualRefresh(true)` עם קפסולה צפה (`#ptr-indicator`) ללא הזזת `#app-shell`.

### ה. הגנת ארכיון בנעילה רכה (Soft-Lock Archive Editing)

1. **תצוגת אקורדיון ללא מחיקה:** בטאב הכספים, מחזורים סגורים נפתחים באקורדיון (`expandedPeriodIds`) ומציגים את ההוצאות ההיסטוריות עם פעולת עריכה בלבד (`allowDelete: false`).
2. **שמירה על שלמות ההתחשבנות:** בעריכת הוצאה בעלת `period_id !== null`, המודאל משאיר פתוחים את `title`, `category` ו-`expense_date`, ונועל את השדות הפיננסיים (`amount`, `currency`, `fx_*`, `paid_by`, `split_tomer_pct`). כל עוד הנעילה פעילה, השמירה מעבירה את ערכי המקור הפיננסיים ללא שינוי; פתיחת המנעול ("🔓 עריכת סכום בכל זאת") מאפשרת עדכון מלא להיסטוריה ולגרפים תוך הבהרה שהמאזן הפתוח אינו מושפע.

### ו. מנגנון אופליין, Snapshot מקומי ותור Outbox (`sw.js` & `js/offline.js`)

1. **מטמון נכסים בטוח (`sw.js`):** ה-Service Worker שומר במטמון המקומי רק נכסים סטטיים מאותו Origin (`HTML`, `CSS`, `JS`, `images`), עובד ב-`Network-First` לניווט כדי שגרסאות חדשות ייקלטו מיד כשיש רשת, ולא מיירט כלל בקשות אימות, DB או Storage של Supabase.
2. **צילום מצב מקומי (`Snapshot`):** כל טעינה מוצלחת (`loadTables`), החלפת מרחב, פעולת אופליין בתור או השלמת מחיקה שומרת צילום מצב עדכני ב-`localStorage` (`our_home_snapshot_v1`). בפתיחת האפליקציה ללא קליטה, `bootstrap()` טוענת את ה-Snapshot ומציגה את מלוא הנתונים ללא חסימה.
3. **תור Outbox מלא וביטול לפני סנכרון:** התור (`our_home_outbox_v1`) שומר לפי הסדר 4 סוגי פעולות:
   * **`add_shop_item`:** הוספת מוצר חדש לקניות (`pending_shop_*`), עם תמיכה בסימון בעגלה או הסרה ישירה מהתור (`removePendingShopItem`) עוד לפני חזרת הקליטה.
   * **`toggle_shop`:** סימון מוצר קיים בעגלה (שומר רק את המצב הסופי לכל פריט).
   * **`task_update`:** סימון, קידום, ביטול קידום (`Undo`) או עריכה של משימה/חשבון קיים (שומר רק את העדכון האחרון לכל פריט).
   * **`add_expense`:** הוספת הוצאה חדשה (`pending_exp_*`), עם אפשרות הסרה ישירה מהתור (`removePendingExpense`). כל פריט שממתין לסנכרון מוצג עם תגית **`⏳ ממתין לסנכרון`** ומסגרת `is-pending-sync` עד לסנכרון.
4. **סנכרון אוטומטי בחזרת קליטה:** באירוע `online`, בתחילת `bootstrap()` ובכל רענון ידני (`manualRefresh`), `flushOutbox(getOutboxHandlers())` מזרים את התור לפי הסדר ל-Supabase, טוען את הנתונים העדכניים מהשרת (ומנקה אוטומטית את תגיות `_pendingSync`), מעדכן את ה-Snapshot ומציג Toast עם מספר הפעולות שסונכרנו.

## 7. הנחיות להמשך פיתוח, תחזוקה ודיוק האפיון

* **סביבת בדיקה מקומית (`Live Server`):** מומלץ לבדוק שינויים מקומית דרך `Go Live` ב-VS Code (`http://127.0.0.1:5500`) עם תצוגת מובייל ומחשב לפני ביצוע `Commit & Sync`.
* **סדר עבודה בשינויי ארכיטקטורה:** עדכון סכמת SQL ומדיניות RLS ב-Supabase $\leftarrow$ עדכון `README.md` $\leftarrow$ מימוש בקוד (`js/api.js` $\leftarrow$ `js/ui/*.js`).
* **עדכון גרסת מטמון ב-`sw.js`:** בכל שינוי מהותי בקבצי `CSS`/`JS` או הוספת נכסים חדשים, יש להעלות את מספר הגרסה ב-`CACHE_NAME` כדי שהמכשירים ינקו אוטומטית את המטמון הישן.
* **אימות פעולות `UPDATE` מול RLS:** בכל קריאת `update` קריטית יש לצרף `.select()` ולוודא חזרת רשומה כדי למנוע עדכון שקט של `0` שורות.
* **מניעת השהיית Supabase (`Keep-Alive`):** קובץ `.github/workflows/keep-supabase-alive.yml` מריץ דגימת `GET` כל 3 ימים באמצעות Secrets (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`).