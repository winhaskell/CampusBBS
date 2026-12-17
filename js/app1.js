// 1. 初始化 Supabase 客户端
const supabaseUrl = 'https://vphqdxjsucqvxvrxcull.supabase.co/';
const supabaseKey = 'sb_publishable_-ELHNTxNeX6FlCfImimioA_exTAi_wb';
const _supabase = supabase.createClient(supabaseUrl, supabaseKey);

let posts = [];
let currentCategory = "全部";

const postListEl = document.getElementById("postList");
const postForm = document.getElementById("postForm");
const categoryTabs = document.getElementById("categoryTabs");

// 格式化时间显示
function formatTime(isoString) {
  if (!isoString) return "";
  const now = new Date(isoString);
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

// 从 Supabase 云端加载所有帖子
async function fetchPosts() {
  postListEl.innerHTML = `<div class="card" style="text-align:center;color:#6b7280;">正在连接云端加载动态...</div>`;

  const { data, error } = await _supabase
    .from("posts")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("加载帖子失败:", error);
    postListEl.innerHTML = `<div class="card" style="text-align:center;color:#ef4444;">云端加载失败：${escapeHtml(error.message)}</div>`;
    return;
  }

  posts = data || [];
  renderPosts();
}

// 渲染帖子列表
function renderPosts() {
  const filtered = currentCategory === "全部" 
    ? posts 
    : posts.filter(p => p.category === currentCategory);

  if (filtered.length === 0) {
    postListEl.innerHTML = `<div class="card" style="text-align:center;color:#6b7280;">该板块暂时还没有帖子，快来抢沙发吧！</div>`;
    return;
  }

  postListEl.innerHTML = filtered.map(post => `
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
      <div class="post-actions">
        <button class="action-btn" onclick="likePost(${post.id})">
          👍 点赞 (${post.likes || 0})
        </button>
      </div>
    </article>
  `).join("");
}

// 发布新帖子到云端
postForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const author = document.getElementById("authorInput").value.trim();
  const category = document.getElementById("categorySelect").value;
  const content = document.getElementById("contentInput").value.trim();

  if (!author || !content) return;

  const submitBtn = postForm.querySelector('button[type="submit"]');
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = "发布中...";
  }

  const { data, error } = await _supabase
    .from("posts")
    .insert([{ author, category, content, likes: 0 }])
    .select();

  if (submitBtn) {
    submitBtn.disabled = false;
    submitBtn.textContent = "发布帖子";
  }

  if (error) {
    console.error("发布失败:", error);
    alert("发布失败：" + error.message);
    return;
  }

  // 将云端返回的新帖子（含真实 id 和时间）插入列表最前面
  if (data && data.length > 0) {
    posts.unshift(data[0]);
  }
  
  document.getElementById("contentInput").value = "";
  renderPosts();
});

// 云端点赞功能
window.likePost = async function(id) {
  const target = posts.find(p => p.id === id);
  if (!target) return;

  const newLikes = (target.likes || 0) + 1;
  // 先乐观更新界面，让点击零延迟
  target.likes = newLikes;
  renderPosts();

  const { error } = await _supabase
    .from("posts")
    .update({ likes: newLikes })
    .eq("id", id);

  if (error) {
    console.error("点赞同步失败:", error);
  }
};

// 切换板块
categoryTabs.addEventListener("click", (e) => {
  if (!e.target.classList.contains("tab")) return;
  document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
  e.target.classList.add("active");
  currentCategory = e.target.dataset.category;
  renderPosts();
});

// 防 XSS 简单转义
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// 首次加载从云端拉取数据
fetchPosts();
