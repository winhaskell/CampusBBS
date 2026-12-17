// 初始化默认演示数据（方便你直接预览效果）
const defaultPosts = [
  {
    id: 1,
    author: "图书馆常驻选手",
    category: "失物招领",
    content: "今天下午在三楼自习室靠窗位置捡到一副白色 AirPods 耳机盒，已交给一楼服务台阿姨啦，失主快去认领！",
    likes: 12,
    created_at: "2026-12-18 00:30"
  },
  {
    id: 2,
    author: "大四学姐",
    category: "二手闲置",
    content: "毕业出九成新台灯 + 考研英语真题全套，宿舍楼下自提，打包带走 30 元还送一盒咖啡！",
    likes: 5,
    created_at: "2026-12-17 21:15"
  },
  {
    id: 3,
    author: "某不愿透露姓名的同学",
    category: "匿名树洞",
    content: "晚风吹过操场的时候，突然觉得大学四年过得好快啊，希望期末周大家都能顺利不挂科！",
    likes: 28,
    created_at: "2026-12-17 19:40"
  }
];

let posts = JSON.parse(localStorage.getItem("campus_bbs_posts")) || defaultPosts;
let currentCategory = "全部";

const postListEl = document.getElementById("postList");
const postForm = document.getElementById("postForm");
const categoryTabs = document.getElementById("categoryTabs");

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
          <div class="avatar">${escapeHtml(post.author.slice(0, 1))}</div>
          <div>
            <div class="author-name">${escapeHtml(post.author)}</div>
            <div class="post-time">${post.created_at}</div>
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

// 发布新帖子
postForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const author = document.getElementById("authorInput").value.trim();
  const category = document.getElementById("categorySelect").value;
  const content = document.getElementById("contentInput").value.trim();

  if (!author || !content) return;

  const now = new Date();
  const timeStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')} ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;

  const newPost = {
    id: Date.now(),
    author,
    category,
    content,
    likes: 0,
    created_at: timeStr
  };

  posts.unshift(newPost);
  localStorage.setItem("campus_bbs_posts", JSON.stringify(posts));
  
  document.getElementById("contentInput").value = "";
  renderPosts();
});

// 点赞功能
window.likePost = function(id) {
  const target = posts.find(p => p.id === id);
  if (target) {
    target.likes = (target.likes || 0) + 1;
    localStorage.setItem("campus_bbs_posts", JSON.stringify(posts));
    renderPosts();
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

// 首次加载渲染
renderPosts();
