const express = require('express');
const session = require('express-session');
const multer = require('multer');
const bcrypt = require('bcryptjs');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir);

const ADMIN_USERNAME = 'yangchenbj03';
const ADMIN_PASSWORD_HASH = bcrypt.hashSync('981120', 10);
const ACCESS_CODE = 'shenyangzipin';

app.use(express.json());
app.use(session({
    secret: 'cocreation-2026-secret-key',
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 24 * 60 * 60 * 1000 }
}));

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadsDir),
    filename: (req, file, cb) => {
        const safeName = Buffer.from(file.originalname, 'latin1').toString('utf8');
        const ext = path.extname(safeName);
        const base = path.basename(safeName, ext);
        const timestamp = Date.now();
        cb(null, `${base}_${timestamp}${ext}`);
    }
});
const upload = multer({ storage, limits: { fileSize: 50 * 1024 * 1024 } });

function requireAccess(req, res, next) {
    if (req.session.hasAccess) return next();
    res.status(403).json({ message: '请先输入访问口令' });
}

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

app.post('/api/access', (req, res) => {
    const { code } = req.body;
    if (code === ACCESS_CODE) {
        req.session.hasAccess = true;
        res.json({ success: true });
    } else {
        res.status(401).json({ success: false, message: '口令错误' });
    }
});

app.get('/api/session', (req, res) => {
    res.json({ isAdmin: !!req.session.isAdmin, hasAccess: !!req.session.hasAccess });
});

app.use('/uploads', requireAccess, express.static(uploadsDir));

app.post('/api/login', requireAccess, (req, res) => {
    const { username, password } = req.body;
    if (username === ADMIN_USERNAME && bcrypt.compareSync(password, ADMIN_PASSWORD_HASH)) {
        req.session.isAdmin = true;
        res.json({ success: true });
    } else {
        res.status(401).json({ success: false, message: '账号或密码错误' });
    }
});

app.post('/api/logout', (req, res) => {
    req.session.isAdmin = false;
    res.json({ success: true });
});

app.post('/api/upload', requireAccess, (req, res) => {
    if (!req.session.isAdmin) return res.status(403).json({ message: '无权限' });
    upload.single('file')(req, res, (err) => {
        if (err) return res.status(400).json({ message: err.message });
        if (!req.file) return res.status(400).json({ message: '未选择文件' });
        const safeName = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
        res.json({ success: true, filename: req.file.filename, originalName: safeName });
    });
});

app.get('/api/files', requireAccess, (req, res) => {
    const files = fs.readdirSync(uploadsDir).map(filename => {
        const stat = fs.statSync(path.join(uploadsDir, filename));
        const parts = filename.match(/^(.+)_(\d+)(\.[^.]+)$/);
        const displayName = parts ? `${parts[1]}${parts[3]}` : filename;
        return {
            filename,
            displayName,
            size: stat.size,
            uploadTime: stat.mtime.toISOString()
        };
    }).sort((a, b) => new Date(b.uploadTime) - new Date(a.uploadTime));
    res.json(files);
});

app.delete('/api/files/:filename', requireAccess, (req, res) => {
    if (!req.session.isAdmin) return res.status(403).json({ message: '无权限' });
    const filepath = path.join(uploadsDir, req.params.filename);
    if (!fs.existsSync(filepath)) return res.status(404).json({ message: '文件不存在' });
    fs.unlinkSync(filepath);
    res.json({ success: true });
});

// Scores
const scoresFile = path.join(__dirname, 'scores.json');
function loadScores() {
    if (fs.existsSync(scoresFile)) return JSON.parse(fs.readFileSync(scoresFile, 'utf8'));
    return [
        { name: '第1组「大盘小低」', rounds: [null, null, null, null], likes: 0 },
        { name: '第2组「大盘小高」', rounds: [null, null, null, null], likes: 0 },
        { name: '第3组「商务小低」', rounds: [null, null, null, null], likes: 0 },
        { name: '第4组「商务小高」', rounds: [null, null, null, null], likes: 0 }
    ];
}
function saveScores(data) { fs.writeFileSync(scoresFile, JSON.stringify(data, null, 2)); }

app.get('/api/scores', (req, res) => {
    res.json(loadScores());
});

app.post('/api/scores', requireAccess, (req, res) => {
    if (!req.session.isAdmin) return res.status(403).json({ message: '无权限' });
    const { groupIndex, rounds, likes } = req.body;
    const scores = loadScores();
    if (groupIndex < 0 || groupIndex >= scores.length) return res.status(400).json({ message: '无效分组' });
    if (rounds) scores[groupIndex].rounds = rounds;
    if (likes !== undefined) scores[groupIndex].likes = likes;
    saveScores(scores);
    res.json({ success: true });
});

app.listen(PORT, () => {
    console.log(`\n  共创网站已启动！`);
    console.log(`  本地访问: http://localhost:${PORT}`);
    console.log(`  访问口令: ${ACCESS_CODE}`);
    console.log(`  管理员账号: ${ADMIN_USERNAME}\n`);
});
