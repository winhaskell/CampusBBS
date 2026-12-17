// 1. 初始化 Supabase 客户端
const supabaseUrl = 'https://vphqdxjsucqvxvrxcull.supabase.co/';
const supabaseKey = 'sb_publishable_-ELHNTxNeX6FlCfImimioA_exTAi_wb';
const _supabase = supabase.createClient(supabaseUrl, supabaseKey);

// 管理员通用删帖口令（建议改成只有你自己知道的密码）
const ADMIN_DELETE_CODE = "admin888";
// 发帖冷却时间（毫秒），这里设为 15 秒防刷屏
const COOLDOWN_MS = 15000;

let posts = [];
let commentsMap = {}; // 按 post_id 存储对应评论列表
let currentCategory = "全部";
let lastActionTime = 0;

const postListEl = document.getElementById("postList");
const postForm = document.getElementById("postForm");
const categoryTabs = document.getElementById("categoryTabs");

// 格式化时间
function formatTime(isoString) {
  if (!isoString) return "";
  const now = new Date(isoString);
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

// 检查是否处于防刷屏冷却期
function checkCooldown() {
  const now = Date.now();
  const diff = now - lastActionTime;
  if (diff < COOLDOWN_MS) {
    const waitSec = Math.ceil((COOLDOWN_MS - diff) / 1000);
    alert(`操作太快啦，休息一下，请 ${waitSec} 秒后再试！`);
    return false;
  }
  return true;
}

// 从云端同时加载帖子和所有评论
async function fetchPostsAndComments() {
  postListEl.innerHTML = `<div class="card" style="text-align:center;color:#6b7280;">正在同步云端动态...</div>`;

  const [postsRes, commentsRes] = await Promise.all([
    _supabase.from("posts").select("*").order("created_at", { ascending: false }),
    _supabase.from("comments").select("*").order("created_at", { ascending: true })
  ]);

  if (postsRes.error) {
    postListEl.innerHTML = `<div class="card" style="text-align:center;color:#ef4444;">加载失败：${escapeHtml(postsRes.error.message)}</div>`;
    return;
  }

  posts = postsRes.data || [];
  
  // 整理评论到对应的帖子 ID 下
  commentsMap = {};
  (commentsRes.data || []).forEach(c => {
    if (!commentsMap[c.post_id]) commentsMap[c.post_id] = [];
    commentsMap[c.post_id].push(c);
  });

  renderPosts();
}

// 渲染帖子列表（含评论区与删除按钮）
function renderPosts() {
  const filtered = currentCategory === "全部" 
    ? posts 
    : posts.filter(p => p.category === currentCategory);

  if (filtered.length === 0) {
    postListEl.innerHTML = `<div class="card" style="text-align:center;color:#6b7280;">该板块暂时还没有帖子，快来抢沙发吧！</div>`;
    return;
  }

  postListEl.innerHTML = filtered.map(post => {
    const postComments = commentsMap[post.id] || [];
    return `
    <article class="card">
      <div class="post-header">
        <div class="author-info">
          <div class="avatar">${escapeHtml((post.author || "匿").slice(0, 1))}</div>
          <div>
            <div class="author-name">${escapeHtml(post.author || "匿名同学")}</div>
            <div class="post-time">${formatTime(post.created_at)}</div>
          </div>
        </div>
        <span class="badge">${escapeHtml(post.category)}</span>
      </div>
      
      <div class="post-content">${escapeHtml(post.content)}</div>
      
      <div class="post-actions" style="display:flex;gap:10px;align-items:center;margin-top:12px;">
        <button class="action-btn" onclick="likePost(${post.id})">
          👍 点赞 (${post.likes || 0})
        </button>
        <button class="action-btn" onclick="toggleComments(${post.id})">
          💬 评论 (${postComments.length})
        </button>
        <button class="action-btn" onclick="deletePost(${post.id})" style="margin-left:auto;color:#ef4444;">
          🗑️ 删除
        </button>
      </div>

      <!-- 评论回复区域（默认折叠，点击评论按钮展开） -->
      <div id="comments-box-${post.id}" style="display:none;margin-top:12px;padding-top:12px;border-top:1px solid #f3f4f6;">
        <div class="comment-list" style="margin-bottom:10px;">
          ${postComments.length === 0 
            ? `<div style="font-size:13px;color:#9ca3af;">暂无回复，来发表第一条评论吧~</div>` 
            : postComments.map(c => `
              <div style="background:#f9fafb;padding:8px 12px;border-radius:8px;margin-bottom:6px;font-size:14px;">
                <div style="display:flex;justify-content:space-between;font-size:12px;color:#6b7280;margin-bottom:2px;">
                  <strong>${escapeHtml(c.author)}</strong>
                  <span>${formatTime(c.created_at)}</span>
                </div>
                <div style="color:#374151;">${escapeHtml(c.content)}</div>
              </div>
            `).join("")}
        </div>
        <div style="display:flex;gap:6px;">
          <input type="text" id="c-author-${post.id}" placeholder="昵称" style="width:90px;padding:6px 8px;border:1px solid #d1d5db;border-radius:6px;font-size:13px;">
          <input type="text" id="c-content-${post.id}" placeholder="写下你的评论..." style="flex:1;padding:6px 8px;border:1px solid #d1d5db;border-radius:6px;font-size:13px;">
          <button type="button" onclick="addComment(${post.id})" style="padding:6px 12px;background:#3b82f6;color:#fff;border:none;border-radius:6px;cursor:pointer;font-size:13px;">回复</button>
        </div>
      </div>
    </article>
  `}).join("");
}

// 发布新帖子（含防刷屏与口令设置）
postForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!checkCooldown()) return;

  const author = document.getElementById("authorInput").value.trim();
  const category = document.getElementById("categorySelect").value;
  const content = document.getElementById("contentInput").value.trim();

  if (!author || !content) return;
  if (content.length > 1000) {
    alert("帖子内容不能超过 1000 字哦！");
    return;
  }

  // 弹窗让用户设置删帖口令（留空则仅管理员可删）
  const codeInput = prompt("请设置一个删帖口令（例如 1234，用于日后自己删除帖子；留空则仅管理员可删）：", "");
  if (codeInput === null) return; // 用户点了取消则终止发布
  const deleteCode = codeInput.trim();

  const submitBtn = postForm.querySelector('button[type="submit"]');
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = "发布中...";
  }

  const { data, error } = await _supabase
    .from("posts")
    .insert([{ author, category, content, likes: 0, delete_code: deleteCode }])
    .select();

  if (submitBtn) {
    submitBtn.disabled = false;
    submitBtn.textContent = "发布帖子";
  }

  if (error) {
    alert("发布失败：" + error.message);
    return;
  }

  lastActionTime = Date.now();
  if (data && data.length > 0) {
    posts.unshift(data[0]);
  }
  
  document.getElementById("contentInput").value = "";
  renderPosts();
});

// 展开/收起评论区
window.toggleComments = function(postId) {
  const box = document.getElementById(`comments-box-${postId}`);
  if (box) {
    box.style.display = box.style.display === "none" ? "block" : "none";
  }
};

// 发表评论回复
window.addComment = async function(postId) {
  if (!checkCooldown()) return;

  const authorEl = document.getElementById(`c-author-${postId}`);
  const contentEl = document.getElementById(`c-content-${postId}`);
  const author = (authorEl.value.trim() || "热心同学");
  const content = contentEl.value.trim();

  if (!content) {
    alert("请输入评论内容！");
    return;
  }
  if (content.length > 500) {
    alert("评论不能超过 500 字哦！");
    return;
  }

  const { data, error } = await _supabase
    .from("comments")
    .insert([{ post_id: postId, author, content }])
    .select();

  if (error) {
    alert("评论失败：" + error.message);
    return;
  }

  lastActionTime = Date.now();
  if (!commentsMap[postId]) commentsMap[postId] = [];
  if (data && data.length > 0) {
    commentsMap[postId].push(data[0]);
  }

  renderPosts();
  // 保持当前帖子的评论区处于展开状态
  const box = document.getElementById(`comments-box-${postId}`);
  if (box) box.style.display = "block";
};

// 安全删除帖子（需验证口令，防恶意乱删）
window.deletePost = async function(postId) {
  const target = posts.find(p => p.id === postId);
  if (!target) return;

  const inputCode = prompt("请输入发布时设置的删帖口令（或管理员口令）以确认删除：");
  if (inputCode === null) return;

  const trimmedCode = inputCode.trim();
  const isAdmin = trimmedCode === ADMIN_DELETE_CODE;
  const isOwner = target.delete_code && trimmedCode === target.delete_code;

  if (!isAdmin && !isOwner) {
    alert("口令错误，无权删除此帖子！");
    return;
  }

  const { error } = await _supabase
    .from("posts")
    .delete()
    .eq("id", postId);

  if (error) {
    alert("删除失败：" + error.message);
    return;
  }

  posts = posts.filter(p => p.id !== postId);
  delete commentsMap[postId];
  renderPosts();
};

// 云端点赞功能（同一浏览器会话防连点刷赞）
const likedIds = new Set();
window.likePost = async function(id) {
  if (likedIds.has(id)) {
    alert("你已经给这条动态点过赞啦！");
    return;
  }
  const target = posts.find(p => p.id === id);
  if (!target) return;

  likedIds.add(id);
  const newLikes = (target.likes || 0) + 1;
  target.likes = newLikes;
  renderPosts();

  await _supabase
    .from("posts")
    .update({ likes: newLikes })
    .eq("id", id);
};

// 切换板块
categoryTabs.addEventListener("click", (e) => {
  if (!e.target.classList.contains("tab")) return;
  document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
  e.target.classList.add("active");
  currentCategory = e.target.dataset.category;
  renderPosts();
});

// 防 XSS 转义
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// 首次加载
fetchPostsAndComments();




