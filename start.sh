#!/bin/bash
# ============================
# 共创网站一键启动脚本
# ============================
cd "$(dirname "$0")"

echo ""
echo "  🚀 正在启动共创网站..."
echo ""

# 清理旧进程
pkill -f "node server.js" 2>/dev/null
pkill -f "cloudflared tunnel" 2>/dev/null
sleep 1

# 启动服务器
node server.js &
sleep 1

echo "  ✅ 服务器已启动"
echo "  📌 访问口令: shenyangzipin"
echo "  👤 管理员: yangchenbj03 / 981120"
echo ""
echo "  🌐 正在生成公网链接，请稍候..."
echo ""

# 启动 cloudflared 隧道并提取 URL
cloudflared tunnel --url http://localhost:3000 2>&1 | while IFS= read -r line; do
    if echo "$line" | grep -q 'trycloudflare.com'; then
        URL=$(echo "$line" | grep -o 'https://[a-z0-9-]*\.trycloudflare\.com')
        if [ -n "$URL" ]; then
            echo "$URL" | pbcopy
            echo "  ╔══════════════════════════════════════════════════╗"
            echo "  ║                                                  ║"
            echo "  ║  🎉 公网链接已生成（已复制到剪贴板）：          ║"
            echo "  ║                                                  ║"
            echo "  ║  $URL"
            echo "  ║                                                  ║"
            echo "  ║  直接粘贴分享给大家即可！                        ║"
            echo "  ║                                                  ║"
            echo "  ╚══════════════════════════════════════════════════╝"
            echo ""
            echo "  按 Ctrl+C 停止服务"
        fi
    fi
done
