-- 1. 为现有的 posts 表补齐缺失的列（如果已存在会自动跳过）
alter table public.posts add column if not exists author text default '匿名同学';
alter table public.posts add column if not exists category text default '校园日常';
alter table public.posts add column if not exists content text default '';
alter table public.posts add column if not exists likes integer default 0;

-- 2. 确保关闭 RLS 权限限制，允许前端直接读写和点赞
alter table public.posts disable row level security;

-- 3. 强制刷新 Supabase 的 API Schema 缓存
NOTIFY pgrst, 'reload schema';


