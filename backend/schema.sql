-- 32 号住客助手 / SA32. Only the last call at each demonstration desk is retained.
BEGIN IMMEDIATE;
PRAGMA application_id = 0x53413332;
PRAGMA user_version = 1;
CREATE TABLE calls (
    desk TEXT PRIMARY KEY NOT NULL CHECK (desk IN ('A08', 'B03')),
    ticket INTEGER NOT NULL UNIQUE CHECK (ticket > 0),
    state TEXT NOT NULL CHECK (state IN ('pending', 'redirect', 'accepted', 'arrived', 'cancelled')),
    team TEXT NOT NULL CHECK (team IN ('餐厅窗边组', '一楼大堂组', '一楼机动组')),
    updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
COMMIT;
