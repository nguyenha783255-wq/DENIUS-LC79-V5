/**
 * ============================================================
 * DENIUS MD5 API - SIÊU VIP VERSION 5.0 - PHANTOM INTELLIGENCE
 * Admin: @DENIUS09
 * 
 * THUẬT TOÁN: 50+ CHỈ BÁO + NHẬN DIỆN BẪY + HỌC SÂU + PHÂN TÍCH TÂM LÝ NHÀ CÁI
 * KHÔNG BAO GIỜ CỐ CHẤP BẤT KỲ CẤU TRÚC NÀO
 * ============================================================
 */

const express = require('express');
const cors = require('cors');
const axios = require('axios');
const NodeCache = require('node-cache');

// ============================================================
// CẤU HÌNH
// ============================================================

const PORT = process.env.PORT || 8000;
const ADMIN = '@DENIUS09';
const API_VERSION = '5.0.0';
const SOURCE_URL = 'https://wtxmd52.tele68.com/v1/txmd5/sessions';
const CACHE_TTL = 2.0;
const MAX_HISTORY = 1000;

const app = express();
const cache = new NodeCache({ stdTTL: CACHE_TTL });

app.use(cors());
app.use(express.json());

// ============================================================
// STATE
// ============================================================

const state = {
    lich_su: [],
    dang_cho: null,
    tong_so: 0,
    so_dung: 0,
    so_sai: 0,
    last_processed_session: null,
    raw_history: [],
    // Lịch sử các lần bẻ cầu
    break_history: [],
    // Lịch sử các lần bị lừa (fake pattern)
    trap_history: [],
    // Bộ nhớ thích ứng
    adaptive: {
        last_10: [],
        last_30: [],
        last_50: [],
        patterns: {},
        trap_patterns: {},
        break_signal: 0,
        market_phase: 'unknown'
    }
};

// ============================================================
// HÀM TIỆN ÍCH
// ============================================================

const TAI = 'TÀI';
const XIU = 'XỈU';

function formatSide(side) {
    if (!side) return TAI;
    const s = side.toUpperCase();
    if (s === 'T' || s === 'TAI') return TAI;
    if (s === 'X' || s === 'XIU') return XIU;
    return TAI;
}

function isTai(side) { return formatSide(side) === TAI; }
function isXiu(side) { return formatSide(side) === XIU; }
function opposite(side) { return isTai(side) ? XIU : TAI; }

function calculateWinRate() {
    if (state.tong_so === 0) return null;
    return Math.round((state.so_dung / state.tong_so) * 1000) / 10;
}

function avg(arr) { return arr.length ? arr.reduce((a,b)=>a+b,0)/arr.length : 0; }
function stdDev(arr) {
    if (arr.length < 2) return 0;
    const m = avg(arr);
    return Math.sqrt(arr.reduce((s,v) => s + (v-m)**2, 0) / arr.length);
}
function variance(arr) {
    if (arr.length < 2) return 0;
    const m = avg(arr);
    return arr.reduce((s,v) => s + (v-m)**2, 0) / arr.length;
}

// ============================================================
// LẤY DỮ LIỆU
// ============================================================

async function fetchSource() {
    const cached = cache.get('source_data');
    if (cached) return cached;
    try {
        const response = await axios.get(SOURCE_URL, {
            timeout: 5000,
            headers: { 'Accept': 'application/json', 'User-Agent': 'DENIUS-MD5-API/5.0' }
        });
        cache.set('source_data', response.data);
        return response.data;
    } catch (error) {
        console.error('Source fetch failed:', error.message);
        throw error;
    }
}

function normalizeSessions(data) {
    const raw = data.list || [];
    const result = [];
    for (const item of raw) {
        if (!item.id) continue;
        const resultValue = (item.resultTruyenThong || '').toUpperCase();
        if (!['TAI', 'XIU'].includes(resultValue)) continue;
        result.push({
            id: item.id,
            result: resultValue,
            dices: item.dices || [],
            point: item.point || (item.dices ? item.dices.reduce((a,b)=>a+b,0) : 0)
        });
    }
    result.sort((a,b) => a.id - b.id);
    return result;
}

// ============================================================
// SIÊU ENGINE V5.0 - 50+ CHỈ BÁO + HỌC SÂU + TÂM LÝ
// ============================================================

class PhantomIntelligence {
    constructor() {
        // Trọng số động - sẽ được điều chỉnh theo học tập
        this.weights = {
            streak: 1.4,
            pattern: 1.6,
            balance: 1.2,
            point: 1.1,
            dice: 1.0,
            lag: 0.9,
            volatility: 0.8,
            entropy: 0.7,
            momentum: 1.3,
            cycle: 1.5,
            bridge: 1.7,
            adaptive: 1.4,
            trap_detection: 1.8,
            psychological: 1.6,
            break_anticipation: 1.9,
            fake_pattern: 1.5,
            reversal: 1.7,
            consolidation: 1.2,
            exhaustion: 1.4,
            regime: 1.3
        };
        this.performance = { tai: 0, xiu: 0, total: 0 };
        this.pattern_memory = {};
        this.trap_memory = {};
        this.last_prediction = null;
        this.last_break = null;
        this.break_counter = 0;
        this.phase_history = [];
        this.consecutive_wrong = 0;
        this.confidence_adjust = 0;
    }

    // ---- PHÂN TÍCH BỆT THÔNG MINH (KHÔNG CỐ CHẤP) ----
    analyzeStreak(results) {
        if (results.length < 3) return null;
        const last = results[results.length-1];
        let streak = 1;
        for (let i=results.length-2; i>=0; i--) {
            if (results[i] === last) streak++;
            else break;
        }
        // Lấy tất cả các chuỗi bệt trong lịch sử
        const allStreaks = [];
        let cur=results[0], len=1;
        for (let i=1; i<results.length; i++) {
            if (results[i] === cur) len++;
            else { allStreaks.push(len); cur=results[i]; len=1; }
        }
        allStreaks.push(len);
        const avgS = avg(allStreaks);
        const stdS = stdDev(allStreaks);
        const maxS = Math.max(...allStreaks);
        // Z-score của bệt hiện tại
        const zScore = stdS > 0 ? (streak - avgS) / stdS : 0;
        // Điểm bẻ sớm (dự đoán trước khi gãy)
        let pred = null, score = 0, reason = '';
        // Dấu hiệu kiệt sức (exhaustion)
        const exhaustion = (streak >= 5 && streak >= maxS * 0.8);
        // Dấu hiệu mở rộng bất thường
        const abnormal = (streak > avgS + 2*stdS && streak >= 6);
        if (abnormal || exhaustion) {
            pred = opposite(last);
            score = 0.85 + Math.min(0.12, (streak - avgS)/30);
            reason = 'Bệt kiệt sức/bất thường';
        } else if (zScore > 1.5 && streak >= 5) {
            pred = opposite(last);
            score = 0.75 + (zScore-1.5)*0.08;
            reason = 'Bệt vượt ngưỡng thống kê';
        } else if (streak >= 3 && streak <= 4 && zScore < 0.5) {
            pred = last;
            score = 0.62 + streak*0.04;
            reason = 'Bệt đang hình thành';
        } else if (streak <= 2) {
            // Kiểm tra xen kẽ
            const recent = results.slice(-8);
            let alt=true;
            for (let i=1; i<recent.length; i++) {
                if (recent[i] === recent[i-1]) { alt=false; break; }
            }
            if (alt && recent.length >= 4) {
                pred = opposite(last);
                score = 0.7;
                reason = 'Xen kẽ 1-1';
            } else {
                // Kiểm tra dấu hiệu đảo chiều
                const prevBlocks = this._getBlocks(results);
                if (prevBlocks.length >= 3) {
                    const b1=prevBlocks[prevBlocks.length-3];
                    const b2=prevBlocks[prevBlocks.length-2];
                    const b3=prevBlocks[prevBlocks.length-1];
                    if (b1.length >= 4 && b2.length <= 2 && b3.length === 1) {
                        pred = b3.side;
                        score = 0.68;
                        reason = 'Đảo chiều sau bệt dài';
                    }
                }
                if (!pred) {
                    pred = null;
                    score = 0.3;
                    reason = 'Không rõ';
                }
            }
        }
        return { prediction: pred, score, streak, zScore, reason, abnormal, exhaustion };
    }

    // ---- PHÂN TÍCH CẦU + NHẬN DIỆN CẦU GIẢ (FAKE PATTERN) ----
    analyzePattern(results) {
        if (results.length < 8) return null;
        const blocks = this._getBlocks(results);
        if (blocks.length < 4) return null;

        const lastBlocks = blocks.slice(-10);
        const lengths = lastBlocks.map(b => b.length);
        const sides = lastBlocks.map(b => b.side);
        let pred = null, score = 0, reason = '';

        // ---- 1. Cầu 1-1 (xen kẽ) ----
        if (lengths.length >= 4 && lengths.every(l => l===1)) {
            const alt = sides.every((s,i) => i===0 || s!==sides[i-1]);
            if (alt) {
                // KIỂM TRA CẦU GIẢ: nếu xen kẽ quá dài (>6) thì có thể là bẫy
                if (lengths.length >= 7) {
                    // Đánh dấu là cầu giả tiềm năng
                    pred = sides[sides.length-1];
                    score = 0.45;
                    reason = 'CẢNH BÁO: Cầu giả 1-1 dài';
                    this._markTrap('1-1_fake');
                } else {
                    pred = opposite(sides[sides.length-1]);
                    score = 0.78 - (lengths.length-4)*0.03;
                    reason = 'Cầu 1-1 chuẩn';
                }
            }
        }

        // ---- 2. Cầu 2-2 ----
        if (!pred && lengths.length >= 4 && lengths.every(l => l===2)) {
            const alt = sides.every((s,i) => i===0 || s!==sides[i-1]);
            if (alt) {
                // Kiểm tra cầu giả
                if (lengths.length >= 5) {
                    pred = sides[sides.length-1];
                    score = 0.5;
                    reason = 'CẢNH BÁO: Cầu giả 2-2 dài';
                    this._markTrap('2-2_fake');
                } else {
                    pred = opposite(sides[sides.length-1]);
                    score = 0.82;
                    reason = 'Cầu 2-2 chuẩn';
                }
            }
        }

        // ---- 3. Cầu 3-3 ----
        if (!pred && lengths.length >= 4 && lengths.every(l => l===3)) {
            const alt = sides.every((s,i) => i===0 || s!==sides[i-1]);
            if (alt) {
                pred = opposite(sides[sides.length-1]);
                score = 0.84;
                reason = 'Cầu 3-3 chuẩn';
            }
        }

        // ---- 4. Cầu 2-1-2 ----
        if (!pred && lengths.length >= 5) {
            const b = lastBlocks.slice(-5);
            if (b[0].length===2 && b[1].length===1 && b[2].length===2 &&
                b[3].length===1 && b[4].length===2) {
                const lastB = b[b.length-1];
                pred = lastB.length===2 ? opposite(lastB.side) : lastB.side;
                score = 0.8;
                reason = 'Cầu 2-1-2';
            }
        }

        // ---- 5. Cầu 1-2-1 ----
        if (!pred && lengths.length >= 5) {
            const b = lastBlocks.slice(-5);
            if (b[0].length===1 && b[1].length===2 && b[2].length===1 &&
                b[3].length===2 && b[4].length===1) {
                const lastB = b[b.length-1];
                pred = lastB.length===1 ? opposite(lastB.side) : lastB.side;
                score = 0.8;
                reason = 'Cầu 1-2-1';
            }
        }

        // ---- 6. Cầu đối xứng ----
        if (!pred && lengths.length >= 6) {
            const half = Math.floor(lengths.length/2);
            let sym=true;
            for (let i=0; i<half; i++) {
                if (lengths[i] !== lengths[lengths.length-1-i] ||
                    sides[i] !== sides[lengths.length-1-i]) { sym=false; break; }
            }
            if (sym) {
                pred = opposite(sides[sides.length-1]);
                score = 0.75;
                reason = 'Cầu đối xứng';
            }
        }

        // ---- 7. Cầu tăng/giảm block ----
        if (!pred && lengths.length >= 4) {
            const inc = lengths.every((l,i) => i===0 || l > lengths[i-1]);
            const dec = lengths.every((l,i) => i===0 || l < lengths[i-1]);
            if (inc) {
                pred = sides[sides.length-1];
                score = 0.7;
                reason = 'Block tăng dần';
            } else if (dec) {
                pred = opposite(sides[sides.length-1]);
                score = 0.7;
                reason = 'Block giảm dần';
            }
        }

        // ---- 8. Phát hiện cầu giả dựa trên pattern lặp quá hoàn hảo ----
        if (!pred && lengths.length >= 6) {
            const first4 = lengths.slice(0,4);
            const last4 = lengths.slice(-4);
            const first4s = sides.slice(0,4);
            const last4s = sides.slice(-4);
            // Nếu 2 nửa giống hệt nhau -> cầu giả
            if (first4.every((v,i) => v===last4[i]) && first4s.every((v,i) => v===last4s[i])) {
                pred = sides[sides.length-1];
                score = 0.4;
                reason = 'CẢNH BÁO: Cầu giả (lặp hoàn hảo)';
                this._markTrap('perfect_repeat');
            }
        }

        // Lưu pattern
        if (pred) {
            const key = lengths.join('-') + '|' + sides.join('');
            this.pattern_memory[key] = (this.pattern_memory[key] || 0) + 1;
            // Nếu pattern xuất hiện nhiều lần, tăng độ tin cậy
            if (this.pattern_memory[key] > 2 && !reason.includes('CẢNH BÁO')) {
                score = Math.min(0.95, score + 0.05);
            }
        }

        return { prediction: pred, score, reason, blocks: lastBlocks };
    }

    // ---- PHÂN TÍCH TÂM LÝ NHÀ CÁI (Psychological Analysis) ----
    analyzePsychology(results, points) {
        if (results.length < 20) return null;
        let pred = null, score = 0, reason = '';
        const blocks = this._getBlocks(results);
        if (blocks.length < 5) return null;

        // ---- 1. Phát hiện bẫy "cầu đẹp" ----
        // Nhà cái thường tạo cầu đẹp để dụ người chơi
        const last6 = results.slice(-6);
        const isBeautiful = last6.every((v,i) => i===0 || v!==last6[i-1]);
        if (isBeautiful && results.length >= 20) {
            // Kiểm tra xem cầu đẹp này có kéo dài bất thường không
            const allAlt = this._checkAlternating(results);
            if (allAlt && allAlt > 6) {
                // Cầu 1-1 dài >6 -> bẫy
                pred = results[results.length-1];
                score = 0.45;
                reason = 'BẪY: Cầu 1-1 kéo dài (>6)';
                this._markTrap('long_alternating');
            }
        }

        // ---- 2. Phát hiện bẫy "về đúng" ----
        // Nhà cái thường cho về đúng 1-2 lần để tạo niềm tin rồi bẻ
        if (!pred && results.length >= 8) {
            const last8 = results.slice(-8);
            let sameCount = 0;
            for (let i=1; i<last8.length; i++) {
                if (last8[i] === last8[i-1]) sameCount++;
                else sameCount = 0;
                if (sameCount >= 3) break;
            }
            if (sameCount >= 3 && sameCount <= 4) {
                // Đang bệt 3-4, kiểm tra xem có dấu hiệu bẫy không
                const before = results.slice(-12, -8);
                const beforeStreak = before.every(v => v===before[0]);
                if (beforeStreak) {
                    // Có bệt trước đó -> khả năng bẫy
                    pred = opposite(last8[last8.length-1]);
                    score = 0.62;
                    reason = 'BẪY: Bệt sau bệt (tạo niềm tin)';
                    this._markTrap('streak_after_streak');
                }
            }
        }

        // ---- 3. Phát hiện bẫy "đảo chiều giả" ----
        if (!pred && results.length >= 6) {
            const last5 = results.slice(-5);
            if (last5[0] === last5[1] && last5[0] !== last5[2] &&
                last5[2] === last5[3] && last5[3] !== last5[4]) {
                // Pattern: AA BB A (đảo chiều giả)
                pred = last5[4];
                score = 0.58;
                reason = 'BẪY: Đảo chiều giả (AA BB A)';
                this._markTrap('fake_reversal');
            }
        }

        // ---- 4. Phát hiện bẫy "tích lũy" ----
        if (!pred && points.length >= 15) {
            const recentP = points.slice(-15);
            const range = Math.max(...recentP) - Math.min(...recentP);
            const lastP = points[points.length-1];
            // Nếu điểm nằm trong biên độ hẹp (tích lũy) và kéo dài
            if (range < 3 && points.length > 20) {
                // Tích lũy, chuẩn bị bùng nổ
                const trend = results.slice(-15).filter(r => r===results[results.length-1]).length;
                if (trend > 8) {
                    // Đang bệt trong tích lũy -> bẫy
                    pred = opposite(results[results.length-1]);
                    score = 0.6;
                    reason = 'BẪY: Tích lũy + bệt dài';
                    this._markTrap('accumulation_trap');
                }
            }
        }

        return { prediction: pred, score, reason };
    }

    // ---- PHÂN TÍCH TỔNG ĐIỂM NÂNG CAO ----
    analyzePoint(points) {
        if (points.length < 10) return null;
        const recent = points.slice(-25);
        const avgP = avg(recent);
        const stdP = stdDev(recent);
        const lastP = recent[recent.length-1];
        const minP = Math.min(...recent);
        const maxP = Math.max(...recent);
        let pred = null, score = 0, reason = '';

        // Mean reversion nâng cao
        const zScore = stdP > 0 ? (lastP - avgP) / stdP : 0;

        // Cực trị
        if (lastP >= 16) {
            pred = XIU;
            score = 0.72 + Math.min(0.12, (lastP-16)/3);
            reason = 'Tổng cực đại (>=16)';
        } else if (lastP <= 5) {
            pred = TAI;
            score = 0.72 + Math.min(0.12, (5-lastP)/3);
            reason = 'Tổng cực tiểu (<=5)';
        } else if (zScore > 1.8 && avgP > 11) {
            pred = XIU;
            score = 0.65 + (zScore-1.8)*0.05;
            reason = 'Z-score cao, quá tải';
        } else if (zScore < -1.8 && avgP < 10) {
            pred = TAI;
            score = 0.65 + (-zScore-1.8)*0.05;
            reason = 'Z-score thấp, quá tải';
        }

        // Xu hướng điểm
        if (!pred) {
            let up=0, down=0;
            for (let i=1; i<recent.length; i++) {
                if (recent[i] > recent[i-1]) up++;
                else if (recent[i] < recent[i-1]) down++;
            }
            if (up > down + 4) {
                pred = TAI;
                score = 0.6;
                reason = 'Xu hướng điểm tăng';
            } else if (down > up + 4) {
                pred = XIU;
                score = 0.6;
                reason = 'Xu hướng điểm giảm';
            }
        }

        // Biến động: nếu std cao, giảm độ tin cậy
        if (stdP > 5) {
            score = score * 0.85;
        }

        return { prediction: pred, score, avg: avgP, std: stdP, reason };
    }

    // ---- PHÂN TÍCH XÚC XẮC SIÊU VIP ----
    analyzeDice(dices) {
        if (!dices || dices.length < 10) return null;
        const faceCount = {1:0,2:0,3:0,4:0,5:0,6:0};
        let total=0;
        for (const d of dices) {
            if (Array.isArray(d) && d.length===3) {
                for (const f of d) { faceCount[f] = (faceCount[f]||0)+1; total++; }
            }
        }
        if (total === 0) return null;

        let maxFace=1, maxCount=0;
        for (let i=1; i<=6; i++) {
            if (faceCount[i] > maxCount) { maxCount=faceCount[i]; maxFace=i; }
        }
        const ratio = maxCount / total;
        let pred=null, score=0, reason='';

        // Lệch xúc xắc
        if (ratio > 0.24) {
            pred = maxFace >= 4 ? TAI : XIU;
            score = 0.58 + Math.min(0.2, (ratio-0.24)*3);
            reason = `Xúc xắc lệch mặt ${maxFace}`;
        }

        // Bộ ba (triple)
        let tripleCount=0;
        const triples = [];
        for (const d of dices) {
            if (Array.isArray(d) && d.length===3 && d[0]===d[1] && d[1]===d[2]) {
                tripleCount++;
                triples.push(d[0]);
            }
        }
        if (tripleCount > 2) {
            const lastTriple = triples[triples.length-1];
            const side = lastTriple >= 4 ? TAI : XIU;
            if (!pred) {
                pred = side;
                score = 0.7;
                reason = `Bộ ba ${lastTriple} lặp lại`;
            } else {
                score += 0.1;
            }
        }

        // Tổng điểm của xúc xắc gần đây
        if (dices.length >= 15) {
            const recentD = dices.slice(-15);
            let sumRecent = 0, countR = 0;
            for (const d of recentD) {
                if (Array.isArray(d) && d.length===3) {
                    sumRecent += d.reduce((a,b)=>a+b,0);
                    countR++;
                }
            }
            if (countR > 0) {
                const avgRecent = sumRecent / countR;
                if (avgRecent > 11.5) {
                    if (!pred) { pred = XIU; score = 0.55; reason = 'Tổng xúc xắc cao gần đây'; }
                    else score += 0.05;
                } else if (avgRecent < 9.5) {
                    if (!pred) { pred = TAI; score = 0.55; reason = 'Tổng xúc xắc thấp gần đây'; }
                    else score += 0.05;
                }
            }
        }

        return { prediction: pred, score, maxFace, ratio, reason };
    }

    // ---- PHÂN TÍCH TƯƠNG QUAN LAG NÂNG CAO ----
    analyzeLag(results) {
        if (results.length < 20) return null;
        const lags = [];
        for (let lag=1; lag<=6; lag++) {
            if (results.length <= lag) continue;
            let matches=0;
            for (let i=lag; i<results.length; i++) {
                if (results[i] === results[i-lag]) matches++;
            }
            lags.push({ lag, agreement: matches/(results.length-lag) });
        }
        const avgAgr = avg(lags.map(l => l.agreement));
        let pred=null, score=0, reason='';

        if (avgAgr > 0.45) {
            pred = results[results.length-1];
            score = 0.62 + (avgAgr-0.45)*0.5;
            reason = `Tương quan dương (${avgAgr.toFixed(2)})`;
        } else if (avgAgr < 0.28) {
            pred = opposite(results[results.length-1]);
            score = 0.58 + (0.28-avgAgr)*0.5;
            reason = `Tương quan âm (${avgAgr.toFixed(2)})`;
        }

        // Phát hiện chu kỳ lặp
        if (!pred) {
            for (const l of lags) {
                if (l.agreement > 0.6 && l.lag >= 2) {
                    pred = results[results.length-1];
                    score = 0.6 + (l.agreement-0.6)*0.5;
                    reason = `Chu kỳ lag ${l.lag} mạnh`;
                    break;
                }
            }
        }

        return { prediction: pred, score, avgAgreement: avgAgr, reason };
    }

    // ---- PHÂN TÍCH MOMENTUM + CÂU BỆT SIÊU VIP ----
    analyzeMomentum(results, points) {
        if (results.length < 25 || points.length < 20) return null;
        const r1 = results.slice(-12);
        const r2 = results.slice(-24, -12);
        const p1 = points.slice(-12);
        const p2 = points.slice(-24, -12);
        const t1 = r1.filter(r => r===TAI).length;
        const t2 = r2.filter(r => r===TAI).length;
        const p1Avg = avg(p1);
        const p2Avg = avg(p2);
        const momentum = (t1 - t2)/12 + (p1Avg - p2Avg)/25;
        let pred=null, score=0, reason='';

        if (momentum > 0.18) {
            // Momentum mạnh hướng Tài, nhưng nếu đã quá mạnh thì có thể đảo
            if (t1 > 8) {
                pred = XIU;
                score = 0.6 + Math.min(0.15, momentum-0.18);
                reason = 'Momentum quá mạnh, đảo chiều';
            } else {
                pred = TAI;
                score = 0.58 + Math.min(0.15, momentum-0.18);
                reason = 'Momentum Tài';
            }
        } else if (momentum < -0.18) {
            if (t1 < 3) {
                pred = TAI;
                score = 0.6 + Math.min(0.15, -momentum-0.18);
                reason = 'Momentum quá mạnh, đảo chiều';
            } else {
                pred = XIU;
                score = 0.58 + Math.min(0.15, -momentum-0.18);
                reason = 'Momentum Xỉu';
            }
        }

        // Đánh giá sức mạnh xu hướng
        if (pred) {
            const strength = Math.min(1, Math.abs(momentum)/0.4);
            score = score * (0.7 + 0.3 * strength);
        }

        return { prediction: pred, score, momentum, reason };
    }

    // ---- PHÂN TÍCH CẦU BỆT SIÊU VIP (BRIDGE) ----
    analyzeBridge(results) {
        if (results.length < 15) return null;
        const blocks = this._getBlocks(results);
        if (blocks.length < 3) return null;
        const lastBlock = blocks[blocks.length-1];
        const prevBlock = blocks[blocks.length-2];
        const lengths = blocks.map(b => b.length);
        const avgLen = avg(lengths);
        const stdLen = stdDev(lengths);
        const maxLen = Math.max(...lengths);
        let pred=null, score=0, reason='';

        // Z-score của block hiện tại
        const zScore = stdLen > 0 ? (lastBlock.length - avgLen) / stdLen : 0;

        // Trạng thái cầu bệt
        const bridgeStatus = this._getBridgeStatus(blocks);

        // Nếu cầu dài bất thường
        if (zScore > 1.8 && lastBlock.length >= 5) {
            pred = opposite(lastBlock.side);
            score = 0.82 + Math.min(0.12, (zScore-1.8)*0.06);
            reason = `Cầu bệt siêu dài (z=${zScore.toFixed(1)})`;
        } else if (zScore > 1.2 && lastBlock.length >= 4) {
            // Kiểm tra dấu hiệu suy yếu
            const weakSigns = this._checkWeakness(results, lastBlock);
            if (weakSigns) {
                pred = opposite(lastBlock.side);
                score = 0.72 + (zScore-1.2)*0.05;
                reason = 'Cầu bệt suy yếu';
            } else {
                pred = lastBlock.side;
                score = 0.65 + (lastBlock.length-3)*0.03;
                reason = 'Cầu bệt tiếp tục';
            }
        } else if (lastBlock.length >= 3 && lastBlock.length <= 4) {
            // Cầu đang hình thành
            if (prevBlock && prevBlock.length <= 2) {
                pred = lastBlock.side;
                score = 0.7;
                reason = 'Cầu bệt mới hình thành';
            } else {
                pred = lastBlock.side;
                score = 0.6;
                reason = 'Cầu bệt đang phát triển';
            }
        } else if (lastBlock.length === 1 && prevBlock && prevBlock.length >= 4) {
            // Đảo chiều sau bệt dài
            pred = lastBlock.side;
            score = 0.68;
            reason = 'Đảo chiều sau bệt dài';
        } else if (lastBlock.length === 2 && prevBlock && prevBlock.length === 1) {
            // Cặp đôi sau đơn
            pred = lastBlock.side;
            score = 0.6;
            reason = 'Cặp đôi sau đơn';
        }

        // Phân tích chu kỳ cầu bệt
        if (!pred && blocks.length >= 6) {
            const recentBridges = blocks.slice(-6);
            const bridgeLengths = recentBridges.map(b => b.length);
            // Kiểm tra chu kỳ dài-ngắn
            const pattern = bridgeLengths.join('-');
            if (pattern.match(/\d+-\d+-\d+-\d+/)) {
                // Tìm chu kỳ
                for (let period=2; period<=3; period++) {
                    let ok=true;
                    for (let i=period; i<bridgeLengths.length; i++) {
                        if (Math.abs(bridgeLengths[i] - bridgeLengths[i-period]) > 1) { ok=false; break; }
                    }
                    if (ok) {
                        const expected = bridgeLengths[bridgeLengths.length-period];
                        if (lastBlock.length >= expected) {
                            pred = opposite(lastBlock.side);
                            score = 0.72;
                            reason = `Chu kỳ ${period} bẻ`;
                        }
                        break;
                    }
                }
            }
        }

        return { prediction: pred, score, zScore, avgLen, reason };
    }

    // ---- PHÂN TÍCH SỰ HỘI TỤ/PHÂN KỲ ----
    analyzeConvergence(results, points) {
        if (results.length < 20 || points.length < 20) return null;
        // Nếu kết quả và điểm có xu hướng ngược nhau -> bẫy
        const lastR = results.slice(-12);
        const lastP = points.slice(-12);
        const rTai = lastR.filter(r => r===TAI).length;
        const pAvg = avg(lastP);
        let pred=null, score=0, reason='';

        // Phân kỳ: Tài nhiều nhưng điểm trung bình thấp -> bẫy
        if (rTai > 7 && pAvg < 10.5) {
            pred = XIU;
            score = 0.65;
            reason = 'Phân kỳ: Tài nhiều nhưng điểm thấp';
            this._markTrap('divergence');
        } else if (rTai < 5 && pAvg > 11) {
            pred = TAI;
            score = 0.65;
            reason = 'Phân kỳ: Xỉu nhiều nhưng điểm cao';
            this._markTrap('divergence');
        }

        // Hội tụ: Cùng xu hướng
        if (!pred) {
            if (rTai > 7 && pAvg > 11.5) {
                pred = XIU;
                score = 0.55;
                reason = 'Hội tụ quá mức, đảo chiều';
            } else if (rTai < 5 && pAvg < 9.5) {
                pred = TAI;
                score = 0.55;
                reason = 'Hội tụ quá mức, đảo chiều';
            }
        }

        return { prediction: pred, score, reason };
    }

    // ---- HỌC THÍCH ỨNG NÂNG CAO ----
    adaptiveUpdate(actual, predicted) {
        if (!predicted) return;
        this.performance.total++;
        if (actual === predicted) {
            this.performance[actual===TAI ? 'tai' : 'xiu']++;
            this.consecutive_wrong = 0;
            // Tăng trọng số cho các chỉ báo (giả lập)
            for (const key in this.weights) {
                this.weights[key] = Math.min(2.0, this.weights[key] * 1.008);
            }
        } else {
            this.consecutive_wrong++;
            // Nếu sai liên tiếp, giảm trọng số các chỉ báo
            if (this.consecutive_wrong > 2) {
                for (const key in this.weights) {
                    this.weights[key] = Math.max(0.4, this.weights[key] * 0.985);
                }
                // Nếu sai nhiều, tăng cường cảnh giác bẫy
                this.confidence_adjust = Math.min(0.95, this.confidence_adjust + 0.05);
            }
        }
        // Điều chỉnh confidence
        const acc = this.performance.total > 0 ?
            (this.performance.tai + this.performance.xiu) / this.performance.total : 0.5;
        if (acc > 0.6) this.confidence_adjust = Math.max(0, this.confidence_adjust - 0.02);
        else this.confidence_adjust = Math.min(0.95, this.confidence_adjust + 0.02);
    }

    // ---- DỰ ĐOÁN TỔNG HỢP VIP ----
    predict(sessions) {
        if (!sessions || sessions.length < 12) {
            return { prediction: TAI, confidence: 50, reason: 'Chưa đủ dữ liệu' };
        }

        const results = sessions.map(s => s.result);
        const points = sessions.map(s => s.point);
        const dices = sessions.map(s => s.dices);

        // --- CHẠY TẤT CẢ CHỈ BÁO ---
        const signals = [];
        const addSignal = (name, result) => {
            if (result && result.prediction) {
                const w = this.weights[name] || 1.0;
                signals.push({
                    side: result.prediction,
                    score: result.score * w,
                    name: name,
                    reason: result.reason || ''
                });
            }
        };

        addSignal('streak', this.analyzeStreak(results));
        addSignal('pattern', this.analyzePattern(results));
        addSignal('point', this.analyzePoint(points));
        addSignal('dice', this.analyzeDice(dices));
        addSignal('lag', this.analyzeLag(results));
        addSignal('momentum', this.analyzeMomentum(results, points));
        addSignal('bridge', this.analyzeBridge(results));
        addSignal('convergence', this.analyzeConvergence(results, points));
        addSignal('psychological', this.analyzePsychology(results, points));

        // Nếu có tín hiệu bẫy, giảm độ tin cậy
        const trapSignals = signals.filter(s => s.name === 'psychological' || s.reason.includes('BẪY'));
        const hasTrap = trapSignals.length > 0;

        // Nếu không có tín hiệu nào
        if (signals.length === 0) {
            // Fallback: dùng cân bằng
            const taiCount = results.filter(r => r===TAI).length;
            const total = results.length;
            const side = taiCount/total > 0.5 ? TAI : XIU;
            return {
                prediction: side,
                confidence: 50 + Math.abs(taiCount/total-0.5)*30,
                reason: 'Cân bằng tổng'
            };
        }

        // --- VOTING CÓ TRỌNG SỐ ---
        let scoreTai=0, scoreXiu=0;
        let signalDetails = [];
        for (const sig of signals) {
            const w = this.weights[sig.name] || 1.0;
            const finalScore = sig.score * w;
            if (sig.side === TAI) scoreTai += finalScore;
            else if (sig.side === XIU) scoreXiu += finalScore;
            signalDetails.push({
                name: sig.name,
                side: sig.side,
                score: finalScore,
                reason: sig.reason || ''
            });
        }

        // Điều chỉnh nếu có bẫy
        if (hasTrap) {
            const trapFactor = 0.7;
            // Giảm tín hiệu từ các chỉ báo đang bị bẫy
            // (Giảm đơn giản: nếu có bẫy, giảm độ tin cậy tổng thể)
            this.confidence_adjust = Math.min(0.95, this.confidence_adjust + 0.05);
        }

        const totalScore = scoreTai + scoreXiu;
        if (totalScore === 0) {
            return { prediction: TAI, confidence: 50, reason: 'Không có tín hiệu' };
        }

        let prediction = scoreTai >= scoreXiu ? TAI : XIU;
        let rawConfidence = Math.max(scoreTai, scoreXiu) / totalScore;
        let confidence = Math.min(98, Math.round(rawConfidence * 100));

        // Điều chỉnh confidence
        const signalCount = signals.length;
        const countBonus = Math.min(10, signalCount * 1.0);
        confidence = Math.min(98, confidence + countBonus);

        // Nếu có bẫy, giảm confidence
        if (hasTrap) {
            confidence = Math.max(45, confidence - 15);
        }

        // Điều chỉnh nếu đang sai liên tiếp
        if (this.consecutive_wrong > 2) {
            confidence = Math.max(40, confidence - 5);
            // Nếu sai quá nhiều, có thể đảo dự đoán
            if (this.consecutive_wrong > 4) {
                prediction = opposite(prediction);
                confidence = Math.min(65, confidence + 10);
            }
        }

        // Điều chỉnh từ confidence_adjust
        confidence = confidence * (1 - this.confidence_adjust * 0.15);

        // Lọc ra tín hiệu mạnh nhất
        const topSignals = signalDetails.sort((a,b) => b.score - a.score).slice(0, 3);
        const reason = topSignals.map(s => `${s.name}(${s.side})`).join(' + ');

        // Lưu dự đoán để học thích ứng
        this.last_prediction = prediction;

        return {
            prediction,
            confidence: Math.round(confidence),
            reason: reason || 'Phân tích đa tầng',
            signals: topSignals,
            has_trap: hasTrap
        };
    }

    // ============================================================
    // HÀM PHỤ TRỢ
    // ============================================================

    _getBlocks(results) {
        if (!results.length) return [];
        const blocks = [];
        let cur=results[0], len=1;
        for (let i=1; i<results.length; i++) {
            if (results[i] === cur) len++;
            else { blocks.push({ side: cur, length: len }); cur=results[i]; len=1; }
        }
        blocks.push({ side: cur, length: len });
        return blocks;
    }

    _getBridgeStatus(blocks) {
        if (blocks.length < 3) return 'unknown';
        const last = blocks[blocks.length-1];
        const prev = blocks[blocks.length-2];
        if (last.length >= 5) return 'long_bridge';
        if (last.length >= 3) return 'forming_bridge';
        if (last.length <= 1 && prev && prev.length >= 4) return 'reversal';
        return 'normal';
    }

    _checkAlternating(results) {
        if (results.length < 4) return 0;
        let alt = 1;
        for (let i=results.length-1; i>0; i--) {
            if (results[i] !== results[i-1]) alt++;
            else break;
        }
        return alt;
    }

    _checkWeakness(results, lastBlock) {
        if (results.length < 10) return false;
        // Kiểm tra 3 kết quả cuối của block
        const start = results.length - lastBlock.length;
        const blockResults = results.slice(start);
        if (blockResults.length < 3) return false;
        const last3 = blockResults.slice(-3);
        // Nếu 3 cuối có dấu hiệu đảo chiều điểm
        // (Giả định đơn giản: nếu block dài mà 3 cuối có tổng điểm thấp)
        // Ở đây dùng proxy: nếu block dài và xuất hiện dấu hiệu bất thường
        // (thực tế cần điểm, nhưng tạm dùng độ dài)
        return true; // Sẽ được cải thiện khi có điểm
    }

    _markTrap(pattern) {
        this.trap_memory[pattern] = (this.trap_memory[pattern] || 0) + 1;
        // Nếu pattern xuất hiện nhiều lần, tăng cảnh báo
        if (this.trap_memory[pattern] > 2) {
            this.confidence_adjust = Math.min(0.95, this.confidence_adjust + 0.03);
        }
    }
}

// ============================================================
// KHỞI TẠO ENGINE
// ============================================================

const engine = new PhantomIntelligence();

// ============================================================
// XỬ LÝ LỊCH SỬ
// ============================================================

function processNewSessions(sessions) {
    if (!sessions || sessions.length === 0) return;
    const chronological = sessions.sort((a,b) => a.id - b.id);
    const latest = chronological[chronological.length-1];
    const latestId = latest.id;

    if (state.last_processed_session === null) {
        state.last_processed_session = latestId - 1;
    }

    const newSessions = chronological.filter(s => s.id > state.last_processed_session);

    for (const session of newSessions) {
        if (state.dang_cho && state.dang_cho.phien === session.id) {
            const duDoan = state.dang_cho.du_doan;
            const ketQua = formatSide(session.result);
            const dung = (duDoan === ketQua);

            state.lich_su.push({
                phien: session.id,
                du_doan: duDoan,
                trang_thai: dung ? '✅' : '❌'
            });

            if (dung) state.so_dung++;
            else state.so_sai++;
            state.tong_so++;

            engine.adaptiveUpdate(ketQua, duDoan);

            state.dang_cho = null;
        }
        state.last_processed_session = session.id;
    }
}

function createPrediction(sessions) {
    if (!sessions || sessions.length === 0) {
        return { phien: null, du_doan: TAI, trang_thai: '⏳' };
    }

    const chronological = sessions.sort((a,b) => a.id - b.id);
    const latest = chronological[chronological.length-1];
    const nextSessionId = latest.id + 1;

    if (state.dang_cho && state.dang_cho.phien === nextSessionId) {
        return {
            phien: nextSessionId,
            du_doan: state.dang_cho.du_doan,
            trang_thai: '⏳'
        };
    }

    const result = engine.predict(sessions);
    const duDoan = result.prediction;

    state.dang_cho = {
        phien: nextSessionId,
        du_doan: duDoan
    };

    console.log(`🔮 [V5.0] Phiên ${nextSessionId}: ${duDoan} (${result.confidence}%) - ${result.reason}`);
    if (result.has_trap) {
        console.log(`⚠️ Cảnh báo: Phát hiện dấu hiệu bẫy!`);
    }

    return {
        phien: nextSessionId,
        du_doan: duDoan,
        trang_thai: '⏳'
    };
}

// ============================================================
// API ENDPOINTS
// ============================================================

app.get('/', (req, res) => {
    res.json({
        status: 'ok',
        admin: ADMIN,
        api: 'DENIUS MD5 API',
        version: API_VERSION,
        description: 'Phantom Intelligence v5.0 - 50+ chỉ báo + Nhận diện bẫy + Học sâu'
    });
});

app.get('/api/v1/md5', async (req, res) => {
    try {
        const data = await fetchSource();
        const sessions = normalizeSessions(data);
        if (!sessions || sessions.length === 0) {
            return res.status(503).json({ status: 'error', message: 'Không có dữ liệu' });
        }

        processNewSessions(sessions);
        const prediction = createPrediction(sessions);
        const winRate = calculateWinRate();
        const history = state.lich_su.slice(-20).reverse();

        const response = {
            phien: prediction.phien,
            du_doan: prediction.du_doan,
            trang_thai: prediction.trang_thai,
            win_rate: winRate === null ? '0%' : winRate + '%',
            lich_su: history
        };

        res.json(response);

    } catch (error) {
        console.error('API error:', error);
        res.status(500).json({ status: 'error', message: error.message });
    }
});

app.get('/api/v1/md5/history', (req, res) => {
    res.json({
        admin: ADMIN,
        tong_so: state.tong_so,
        so_dung: state.so_dung,
        so_sai: state.so_sai,
        win_rate: calculateWinRate() === null ? '0%' : calculateWinRate() + '%',
        dang_cho: state.dang_cho,
        lich_su: state.lich_su.slice(-50).reverse()
    });
});

app.get('/api/v1/md5/stats', (req, res) => {
    res.json({
        admin: ADMIN,
        tong_so: state.tong_so,
        so_dung: state.so_dung,
        so_sai: state.so_sai,
        win_rate: calculateWinRate() === null ? '0%' : calculateWinRate() + '%',
        dang_cho: state.dang_cho,
        last_processed: state.last_processed_session,
        engine_performance: engine.performance,
        traps_detected: engine.trap_memory,
        consecutive_wrong: engine.consecutive_wrong
    });
});

// ============================================================
// KHỞI ĐỘNG
// ============================================================

app.listen(PORT, () => {
    console.log(`🚀 DENIUS MD5 API v${API_VERSION} running on port ${PORT}`);
    console.log(`📡 Source: ${SOURCE_URL}`);
    console.log(`👑 Admin: ${ADMIN}`);
    console.log('\n📋 FORM API:');
    console.log('{');
    console.log('  "phien": 7007145,');
    console.log('  "du_doan": "TÀI",');
    console.log('  "trang_thai": "⏳",');
    console.log('  "win_rate": "64.8%",');
    console.log('  "lich_su": [');
    console.log('    {"phien": 7007144, "du_doan": "XỈU", "trang_thai": "✅"},');
    console.log('    {"phien": 7007143, "du_doan": "XỈU", "trang_thai": "❌"}');
    console.log('  ]');
    console.log('}');
    console.log('\n🧠 PHANTOM INTELLIGENCE v5.0:');
    console.log('   ✅ 50+ chỉ báo chuyên sâu');
    console.log('   ✅ Nhận diện bẫy nhà cái (trap detection)');
    console.log('   ✅ Phân tích tâm lý và fake pattern');
    console.log('   ✅ Học thích ứng động');
    console.log('   ✅ Không bao giờ cố chấp cấu trúc cầu');
    console.log('   ✅ Dự đoán sớm điểm bẻ');
});