"""Local C-drama tracker backed by SQLite. Run with: python tracker.py"""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import base64
import binascii
import json
import random
import re
import secrets
import socket
import sqlite3
import unicodedata
import os
from urllib.request import Request, urlopen
from urllib.error import URLError
from urllib.parse import urlencode, parse_qsl
from datetime import date
from urllib.parse import urlparse

ROOT = Path(__file__).parent
DATA_DIR = ROOT / "data"
DB = DATA_DIR / "cdrama_tracker.sqlite3"
LEGACY_DB = ROOT / "cdrama_tracker.sqlite3"
POSTER_DIR = ROOT / "posters"
JOURNALS_DIR = ROOT / "journals"
PORT = 8765
def tmdb_token():
    token = os.environ.get('TMDB_READ_ACCESS_TOKEN', '').strip()
    if token: return token
    config = ROOT / 'tmdb_token.txt'
    return config.read_text(encoding='utf-8').strip() if config.is_file() else ''

def tmdb_request(url, headers=None, limit=8*1024*1024):
    with urlopen(Request(url, headers=headers or {}), timeout=15) as response:
        content = response.read(limit + 1)
        if len(content)>limit: raise ValueError('TMDB response is too large.')
        return content
THEME_COUNT = 8
POSTER_TYPES = {'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif','image/heic':'heic','image/heif':'heif'}
GENRES = ('Fantasy','Historical','Modern','Republican','Non-CDrama')
JOURNAL_COLORS = {'Blue':'#4b78a8','Purple':'#8b63b6','Pink':'#d36d9c','Teal':'#2f9d94','Amber':'#d39a45','Red':'#c95f5f','Green':'#669b6f','Slate':'#758397'}
SEED_JOURNALS = (('Blue',2023,1),('Purple',2024,2),('Pink',2025,3),('Teal',2026,4))
MAX_CAST_MEMBERS = 100
def slugify(title):
    plain = unicodedata.normalize('NFKD', str(title)).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', plain).strip('-') or 'show'

def unique_drama_slug(db, title):
    base = slugify(title)
    candidate = base
    suffix = 2
    while db.execute('SELECT 1 FROM dramas WHERE lower(slug)=lower(?)', (candidate,)).fetchone():
        candidate = f'{base}-{suffix}'
        suffix += 1
    return candidate
def norm_cast(name):
    return ''.join(ch for ch in str(name).lower() if ch.isalnum())
CAST_GENDERS = {norm_cast(k): v for k, v in {
    'Ai Mi':'female', 'Ao Ruipeng':'male', 'Bai Lu':'female', 'Bai Shu':'male',
    "Bao Shang'en":'female', 'Bright Vachirawit':'male', 'Chang Huasen':'male', 'Chen Duling':'female',
    'Chen Feiyu':'male', 'Chen Jingke':'male', 'Chen Xingxu':'male', 'Chen Zheyuan':'male',
    'Cheng Lei':'male', 'Cheng Xiao':'female', 'Ci Sha':'male', 'Cui Yuxin':'male',
    'Dai Lu Wa':'female', 'Dai Yunfan':'male', 'Deng Enxi':'female', 'Deng Wei':'male',
    'Dew Jirawat':'male', 'Dilraba Dilmurat':'female', 'Ding Yongdai':'male', 'Ding Yuxi':'male',
    'Dong Si Cheng':'male', 'Dong Sicheng':'male', 'Dylan Wang':'male', 'Esther Wang':'female',
    'Esther Yu':'female', 'Fan Yilun':'male', 'Fang Jin':'female', 'Feng Yilun':'male',
    'Gao Weiguang':'male', 'Guan Xiaotong':'female', 'Gulnezer Bextiyar':'female', 'He Yu':'male',
    'Hou Minghao':'male', 'Hu Yixuan':'female', 'Jia Bing':'male', 'Jiang Peiyao':'female',
    'Jin Shijia':'male', 'Jing Boran':'male', 'Joseph Zeng':'male', 'Ju Jingyi':'female',
    "Kong Xue'er":'female', 'Lai Wei Ming':'male', 'Li Ge Yang':'male', 'Li Hongyi':'male',
    'Li Yitong':'female', 'Li Yunrui':'male', 'Li Yurui':'male', 'Liang Jingkang':'male',
    'Lin Yi':'male', 'Liu Dongxin':'male', 'Liu Xiening':'female', 'Liu Xueyi':'male',
    'Lu Yu Xiao':'female', 'Lu Yuxiao':'female', 'Luo Yunxi':'male', 'Ma Wenyuan':'male',
    'Meng Ziyi':'female', 'Miles Wei':'male', 'Peng Xiaoran':'female', 'Qiao Zhenyu':'male',
    'Qin Lan':'female', 'Quan Yilun':'male', 'Ren Jialun':'male', 'Ren Min':'female',
    'Shen Yujie':'female', 'Song Weilong':'male', 'Su Xiaotong':'female', 'Sun Qian':'female',
    'Sun Zhenni':'female', 'Tan Jianci':'male', 'Tan Songyun':'female', 'Tang Xiaotian':'male',
    'Tian Jiarui':'male', 'Tian Xi Wei':'female', 'Tian Xiwei':'female', 'Tu Tontawan':'female',
    'Wan Peng':'female', 'Wang Churan':'female', 'Wang Herun':'female', 'Wang Xingyue':'male',
    'Wang Yuwen':'female', 'Wang Ziqi':'male', 'Wei Daxun':'male', 'William Chan':'male',
    'Win Metawin':'male', 'Wu Jinyan':'female', 'Wu Lei':'male', 'Xie Keyin':'female',
    'Xu Kai':'male', 'Xu Ruohan':'female', 'Yan An':'male', 'Yang Chao Yue':'female',
    'Yao Chi':'male', 'Zeng Shunxi':'male', 'Zhang Jingyi':'female', 'Zhang Linghe':'male',
    'Zhang Miaoyi':'female', 'Zhang Xincheng':'male', 'Zhao Jinmai':'female', 'Zhao Lusi':'female',
    'Zheng Hehuizi':'female', 'Zhou Keyu':'male', 'Zhou Qi':'male', 'Zhou Ye':'female',
    'Zhou Yiran':'male',
}.items()}
def infer_cast_gender(name):
    return CAST_GENDERS.get(norm_cast(name), '')
MAX_POSTER_BYTES = 8 * 1024 * 1024
MOMENT_CATEGORY_CHECKS = (
    ('Kiss', '💋', re.compile(r'\bkiss(?:es|ed|ing)?\b|\bmake[- ]out\b', re.IGNORECASE)),
    ('Character death', '💀', re.compile(r'\b(?:die|dies|died|dying|dead|death|killed|kill|murdered|murder|passed away|passes away|pass away|perished|perish)\b', re.IGNORECASE)),
    ('Kabedon', '🖐️', re.compile(r'\bkabedon\b', re.IGNORECASE)),
    ('Fight scene', '⚔️', re.compile(r'\b(?:fight|fights|fighting|fought|battle|battles|battling|combat|duel|duels|dueling|attacked|attack|attacks)\b', re.IGNORECASE)),
    ('Wedding', '💍', re.compile(r'\b(?:wedding|weddings|married|marry|marriage|proposal|proposed)\b', re.IGNORECASE)),
    ('Made me cry', '💧', re.compile(r'\b(?:cried|crying|tears|sobbed|sobbing|heartbreaking|tearjerker)\b', re.IGNORECASE)),
    ('Chemistry', '🦋', re.compile(r'\b(?:romantic|flirted|flirting|confessed love|confesses love|fell in love|falling in love|chemistry)\b', re.IGNORECASE)),
    ('Plot point', '📖', re.compile(r'\b(?:plot twist|revealed that|reveals that|secret identity|hidden identity|uncovered the truth|uncover the truth|clue)\b', re.IGNORECASE)),
)


def parse_bool(raw, default=0):
    if raw is None:
        return default
    if isinstance(raw, bool):
        return int(raw)
    if raw in (0, 1):
        return int(raw)
    if isinstance(raw, str):
        value = raw.strip().lower()
        if value in ('', '0', '1', 'true', 'false', 'yes', 'no', 'on', 'off'):
            return 1 if value in ('1', 'true', 'yes', 'on') else 0
    return None


def parse_date(raw, default=None):
    value = str(raw or '').strip()
    if not value:
        return default
    try:
        return date.fromisoformat(value).isoformat()
    except ValueError:
        return None


def connect():
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(DB)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys=ON")
    return db


def init_db():
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    if LEGACY_DB.exists() and not DB.exists():
        LEGACY_DB.replace(DB)
    with connect() as db:
        db.executescript("""
        CREATE TABLE IF NOT EXISTS schema_meta (
          key TEXT PRIMARY KEY, value TEXT NOT NULL DEFAULT ''
        );
        CREATE TABLE IF NOT EXISTS journals (
          id INTEGER PRIMARY KEY, name TEXT NOT NULL, color TEXT NOT NULL, year INTEGER NOT NULL,
          sort_order INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now')),
          UNIQUE(name,year)
        );
        CREATE TABLE IF NOT EXISTS journal_pages (
          id INTEGER PRIMARY KEY, drama_id INTEGER NOT NULL REFERENCES dramas(id) ON DELETE CASCADE,
          image_file TEXT NOT NULL DEFAULT '', caption TEXT NOT NULL DEFAULT '',
          page_number INTEGER, uploaded_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
        CREATE TABLE IF NOT EXISTS dramas (
          id INTEGER PRIMARY KEY, title TEXT NOT NULL, slug TEXT NOT NULL DEFAULT '', url TEXT NOT NULL DEFAULT '',
          episode INTEGER NOT NULL DEFAULT 0, color_theme INTEGER NOT NULL DEFAULT 0,
          dropped INTEGER NOT NULL DEFAULT 0, dropped_at TEXT,
          rewatch INTEGER NOT NULL DEFAULT 0 CHECK(rewatch IN (0,1)),
          group_watch INTEGER NOT NULL DEFAULT 0 CHECK(group_watch IN (0,1)),
          mini INTEGER NOT NULL DEFAULT 0 CHECK(mini IN (0,1)),
          rewatch_of INTEGER REFERENCES dramas(id) ON DELETE SET NULL,
          journal_id INTEGER REFERENCES journals(id) ON DELETE SET NULL,
          release_year INTEGER NOT NULL DEFAULT (CAST(strftime('%Y','now') AS INTEGER)),
          episode_count INTEGER CHECK(episode_count BETWEEN 1 AND 9999),
          show_score REAL CHECK(show_score BETWEEN 0 AND 10),
          romance_rating INTEGER NOT NULL DEFAULT 0 CHECK(romance_rating BETWEEN 0 AND 4),
          butterfly_rating INTEGER NOT NULL DEFAULT 0 CHECK(butterfly_rating BETWEEN 0 AND 4),
          action_rating INTEGER NOT NULL DEFAULT 0 CHECK(action_rating BETWEEN 0 AND 4),
          angry_rating INTEGER NOT NULL DEFAULT 0 CHECK(angry_rating BETWEEN 0 AND 4),
          character_rating INTEGER NOT NULL DEFAULT 0 CHECK(character_rating BETWEEN 0 AND 4),
          plot_rating INTEGER NOT NULL DEFAULT 0 CHECK(plot_rating BETWEEN 0 AND 4),
          visuals_rating INTEGER NOT NULL DEFAULT 0 CHECK(visuals_rating BETWEEN 0 AND 4),
          humour_rating INTEGER NOT NULL DEFAULT 0 CHECK(humour_rating BETWEEN 0 AND 4),
          angst_rating INTEGER NOT NULL DEFAULT 0 CHECK(angst_rating BETWEEN 0 AND 4),
          hashtags TEXT NOT NULL DEFAULT '',
          genre TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '',
          cast_1 TEXT NOT NULL DEFAULT '', cast_2 TEXT NOT NULL DEFAULT '',
          cast_3 TEXT NOT NULL DEFAULT '', cast_4 TEXT NOT NULL DEFAULT '',
          cast_1_gender TEXT NOT NULL DEFAULT '', cast_2_gender TEXT NOT NULL DEFAULT '',
          cast_3_gender TEXT NOT NULL DEFAULT '', cast_4_gender TEXT NOT NULL DEFAULT '',
          poster_url TEXT NOT NULL DEFAULT '',
          poster_file TEXT NOT NULL DEFAULT '',
          created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f','now')),
          completed_at TEXT, watch_start_date TEXT NOT NULL DEFAULT (date('now')), watch_end_date TEXT,
          updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f','now'))
        );
        CREATE TABLE IF NOT EXISTS characters (
          id INTEGER PRIMARY KEY, drama_id INTEGER NOT NULL REFERENCES dramas(id) ON DELETE CASCADE,
          short_form TEXT NOT NULL DEFAULT '', name TEXT NOT NULL, notes TEXT NOT NULL DEFAULT '',
          sort_order INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
        CREATE TABLE IF NOT EXISTS actors (
          id INTEGER PRIMARY KEY, name TEXT NOT NULL, last_name TEXT NOT NULL DEFAULT '',
          first_name TEXT NOT NULL DEFAULT '', english_name TEXT NOT NULL DEFAULT '',
          nickname TEXT NOT NULL DEFAULT '', alt_names TEXT NOT NULL DEFAULT '',
          gender TEXT NOT NULL DEFAULT ''
        );
        CREATE TABLE IF NOT EXISTS cast_members (
          id INTEGER PRIMARY KEY, drama_id INTEGER NOT NULL REFERENCES dramas(id) ON DELETE CASCADE,
          name TEXT NOT NULL, gender TEXT NOT NULL DEFAULT '',
          in_summary INTEGER NOT NULL DEFAULT 0 CHECK(in_summary IN (0,1)),
          in_journal INTEGER NOT NULL DEFAULT 0 CHECK(in_journal IN (0,1)),
          sort_order INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now')),
          actor_id INTEGER REFERENCES actors(id) ON DELETE SET NULL,
          role_type TEXT NOT NULL DEFAULT 'main' CHECK(role_type IN ('main','support','guest'))
        );
        CREATE TABLE IF NOT EXISTS character_cast (
          character_id INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
          cast_member_id INTEGER NOT NULL REFERENCES cast_members(id) ON DELETE CASCADE,
          PRIMARY KEY(character_id,cast_member_id)
        );
        CREATE TABLE IF NOT EXISTS plot_points (
          id INTEGER PRIMARY KEY, drama_id INTEGER NOT NULL REFERENCES dramas(id) ON DELETE CASCADE,
          text TEXT NOT NULL, episode INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
        CREATE TABLE IF NOT EXISTS moments (
          id INTEGER PRIMARY KEY, drama_id INTEGER NOT NULL REFERENCES dramas(id) ON DELETE CASCADE,
          episode INTEGER, emoji TEXT NOT NULL, rating INTEGER NOT NULL CHECK(rating BETWEEN 0 AND 4),
          text TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')),
          rewatch_added INTEGER NOT NULL DEFAULT 0 CHECK(rewatch_added IN (0,1))
        );
        CREATE TABLE IF NOT EXISTS progress_activity (
          id INTEGER PRIMARY KEY, drama_id INTEGER NOT NULL REFERENCES dramas(id) ON DELETE CASCADE,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
        CREATE INDEX IF NOT EXISTS drama_sort ON dramas(updated_at DESC);
        CREATE INDEX IF NOT EXISTS characters_sort ON characters(drama_id, id DESC);
        CREATE INDEX IF NOT EXISTS cast_members_sort ON cast_members(drama_id, sort_order, id);
        CREATE INDEX IF NOT EXISTS plot_sort ON plot_points(drama_id, id DESC);
        CREATE INDEX IF NOT EXISTS moments_sort ON moments(drama_id, id DESC);
        CREATE INDEX IF NOT EXISTS progress_activity_sort ON progress_activity(drama_id, id DESC);
        CREATE INDEX IF NOT EXISTS journals_sort ON journals(year DESC, id DESC);
        CREATE INDEX IF NOT EXISTS journal_pages_drama ON journal_pages(drama_id);
        """)
        # Add the episode column to databases created by earlier tracker versions.
        columns = {row['name'] for row in db.execute('PRAGMA table_info(plot_points)')}
        if 'episode' not in columns:
            db.execute('ALTER TABLE plot_points ADD COLUMN episode INTEGER NOT NULL DEFAULT 0')
        character_columns = {row['name'] for row in db.execute('PRAGMA table_info(characters)')}
        if 'short_form' not in character_columns:
            db.execute("ALTER TABLE characters ADD COLUMN short_form TEXT NOT NULL DEFAULT ''")
        if 'notes' not in character_columns:
            db.execute("ALTER TABLE characters ADD COLUMN notes TEXT NOT NULL DEFAULT ''")
        if 'sort_order' not in character_columns:
            db.execute('ALTER TABLE characters ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0')
            for drama in db.execute('SELECT DISTINCT drama_id FROM characters'):
                character_ids=[r['id'] for r in db.execute('SELECT id FROM characters WHERE drama_id=? ORDER BY id',(drama['drama_id'],))]
                for position,character_id in enumerate(character_ids):
                    db.execute('UPDATE characters SET sort_order=? WHERE id=?',(position,character_id))
        drama_columns = {row['name'] for row in db.execute('PRAGMA table_info(dramas)')}
        for column in ('card_defaults_stopped','journal_defaults_stopped'):
            if column not in drama_columns:
                db.execute(f'ALTER TABLE dramas ADD COLUMN {column} INTEGER NOT NULL DEFAULT 0 CHECK({column} IN (0,1))')
                drama_columns.add(column)
        if 'journal_space' not in drama_columns:
            db.execute("ALTER TABLE dramas ADD COLUMN journal_space TEXT NOT NULL DEFAULT ''")
        cast_columns = {row['name'] for row in db.execute('PRAGMA table_info(cast_members)')}
        if 'photo_size' not in cast_columns:
            db.execute("ALTER TABLE cast_members ADD COLUMN photo_size TEXT NOT NULL DEFAULT ''")
            db.execute("UPDATE cast_members SET photo_size='small' WHERE in_journal=1")
        if 'slug' not in drama_columns:
            db.execute("ALTER TABLE dramas ADD COLUMN slug TEXT NOT NULL DEFAULT ''")
        used_slugs = set()
        for drama in db.execute('SELECT id,title,slug FROM dramas ORDER BY id').fetchall():
            slug = drama['slug']
            if not slug or slug.lower() in used_slugs:
                slug = unique_drama_slug(db, drama['title'])
                db.execute('UPDATE dramas SET slug=? WHERE id=?', (slug, drama['id']))
            used_slugs.add(slug.lower())
        db.execute('CREATE UNIQUE INDEX IF NOT EXISTS drama_slug_unique ON dramas(slug COLLATE NOCASE)')
        drama_columns.add('slug')
        if 'episode_count' not in drama_columns:
            db.execute('ALTER TABLE dramas ADD COLUMN episode_count INTEGER CHECK(episode_count BETWEEN 1 AND 9999)')
            drama_columns.add('episode_count')
        if 'show_score' not in drama_columns:
            db.execute('ALTER TABLE dramas ADD COLUMN show_score REAL CHECK(show_score BETWEEN 0 AND 10)')
            if 'show_rating' in drama_columns:
                db.execute('UPDATE dramas SET show_score=show_rating*2.0 WHERE show_rating IS NOT NULL')
            drama_columns.add('show_score')
        for column in ('romance_rating','butterfly_rating','action_rating','angry_rating','character_rating','plot_rating','visuals_rating','humour_rating','angst_rating'):
            if column not in drama_columns:
                db.execute(f'ALTER TABLE dramas ADD COLUMN {column} INTEGER NOT NULL DEFAULT 0 CHECK({column} BETWEEN 0 AND 4)')
        drama_columns = {row['name'] for row in db.execute('PRAGMA table_info(dramas)')}
        if 'hashtags' not in drama_columns:
            db.execute("ALTER TABLE dramas ADD COLUMN hashtags TEXT NOT NULL DEFAULT ''")
        drama_columns = {row['name'] for row in db.execute('PRAGMA table_info(dramas)')}
        for column in ('genre','notes','cast_1','cast_2','cast_3','cast_4','poster_url','poster_file'):
            if column not in drama_columns:
                db.execute(f"ALTER TABLE dramas ADD COLUMN {column} TEXT NOT NULL DEFAULT ''")
        drama_columns = {row['name'] for row in db.execute('PRAGMA table_info(dramas)')}
        if 'created_at' not in drama_columns:
            db.execute("ALTER TABLE dramas ADD COLUMN created_at TEXT NOT NULL DEFAULT ''")
            db.execute("""UPDATE dramas SET created_at=coalesce(
              (SELECT min(created_at) FROM moments WHERE moments.drama_id=dramas.id),
              (SELECT min(created_at) FROM progress_activity WHERE progress_activity.drama_id=dramas.id),
              strftime('%Y-%m-%d %H:%M:%f','now')) WHERE created_at=''""")
        if 'completed_at' not in drama_columns:
            db.execute('ALTER TABLE dramas ADD COLUMN completed_at TEXT')
        if 'watch_start_date' not in drama_columns:
            db.execute('ALTER TABLE dramas ADD COLUMN watch_start_date TEXT')
            db.execute("UPDATE dramas SET watch_start_date=coalesce(date(created_at),date('now')) WHERE watch_start_date IS NULL")
        if 'watch_end_date' not in drama_columns:
            db.execute('ALTER TABLE dramas ADD COLUMN watch_end_date TEXT')
            db.execute('UPDATE dramas SET watch_end_date=date(completed_at) WHERE completed_at IS NOT NULL')
        db.execute("UPDATE dramas SET completed_at=updated_at WHERE show_score IS NOT NULL AND completed_at IS NULL")
        if 'color_theme' not in drama_columns:
            db.execute('ALTER TABLE dramas ADD COLUMN color_theme INTEGER NOT NULL DEFAULT 0')
            ids = [row['id'] for row in db.execute('SELECT id FROM dramas ORDER BY id')]
            themes = list(range(THEME_COUNT))
            random.SystemRandom().shuffle(themes)
            for index, drama_id in enumerate(ids):
                db.execute('UPDATE dramas SET color_theme=? WHERE id=?', (themes[index % THEME_COUNT], drama_id))
        if 'dropped' not in drama_columns:
            db.execute('ALTER TABLE dramas ADD COLUMN dropped INTEGER NOT NULL DEFAULT 0')
        if 'dropped_at' not in drama_columns:
            db.execute('ALTER TABLE dramas ADD COLUMN dropped_at TEXT')
        if 'release_year' not in drama_columns:
            db.execute(f'ALTER TABLE dramas ADD COLUMN release_year INTEGER NOT NULL DEFAULT {date.today().year}')
        drama_columns = {row['name'] for row in db.execute('PRAGMA table_info(dramas)')}
        for column in ('cast_1_gender','cast_2_gender','cast_3_gender','cast_4_gender'):
            if column not in drama_columns:
                db.execute(f"ALTER TABLE dramas ADD COLUMN {column} TEXT NOT NULL DEFAULT ''")
        for column in ('rewatch','group_watch','mini'):
            if column not in drama_columns:
                db.execute(f'ALTER TABLE dramas ADD COLUMN {column} INTEGER NOT NULL DEFAULT 0 CHECK({column} IN (0,1))')
        if 'rewatch_of' not in drama_columns:
            db.execute('ALTER TABLE dramas ADD COLUMN rewatch_of INTEGER REFERENCES dramas(id) ON DELETE SET NULL')
        for name, year, position in SEED_JOURNALS:
            db.execute('INSERT OR IGNORE INTO journals(name,color,year,sort_order) VALUES(?,?,?,?)',(name,JOURNAL_COLORS[name],year,position))
        drama_columns = {row['name'] for row in db.execute('PRAGMA table_info(dramas)')}
        if 'journal_id' not in drama_columns:
            db.execute('ALTER TABLE dramas ADD COLUMN journal_id INTEGER REFERENCES journals(id) ON DELETE SET NULL')
            drama_columns.add('journal_id')
        if not db.execute("SELECT key FROM schema_meta WHERE key='journals_backfilled'").fetchone():
            teal = db.execute("SELECT id FROM journals WHERE name='Teal' AND year=2026").fetchone()
            pink = db.execute("SELECT id FROM journals WHERE name='Pink' AND year=2025").fetchone()
            cutoff = db.execute("SELECT min(id) AS id FROM dramas WHERE lower(title) LIKE '%blossom%through%cloud%'").fetchone()['id']
            if teal and cutoff:
                db.execute('UPDATE dramas SET journal_id=? WHERE journal_id IS NULL AND id>=?',(teal['id'],cutoff))
            if pink:
                db.execute('UPDATE dramas SET journal_id=? WHERE journal_id IS NULL',(pink['id'],))
            db.execute("INSERT INTO schema_meta(key,value) VALUES('journals_backfilled','1')")
        if not db.execute("SELECT key FROM schema_meta WHERE key='cast_migrated'").fetchone():
            for drama in db.execute('SELECT * FROM dramas ORDER BY id'):
                for index in range(1,5):
                    name = str(drama[f'cast_{index}'] or '').strip()
                    if not name: continue
                    if db.execute('SELECT id FROM cast_members WHERE drama_id=? AND lower(name)=lower(?)',(drama['id'],name)).fetchone(): continue
                    db.execute('INSERT INTO cast_members(drama_id,name,gender,in_summary,in_journal,sort_order) VALUES(?,?,?,?,?,?)',(drama['id'],name,str(drama[f'cast_{index}_gender'] or '').strip().lower(),1,1,index))
            db.execute("INSERT INTO schema_meta(key,value) VALUES('cast_migrated','1')")
            for drama_id in [row['id'] for row in db.execute('SELECT id FROM dramas')]:
                sync_legacy_cast(db, drama_id)
        cast_columns = {row['name'] for row in db.execute('PRAGMA table_info(cast_members)')}
        if 'actor_id' not in cast_columns:
            db.execute('ALTER TABLE cast_members ADD COLUMN actor_id INTEGER REFERENCES actors(id) ON DELETE SET NULL')
        if 'role_type' not in cast_columns:
            db.execute("ALTER TABLE cast_members ADD COLUMN role_type TEXT NOT NULL DEFAULT 'main' CHECK(role_type IN ('main','support','guest'))")
        actor_columns = {row['name'] for row in db.execute('PRAGMA table_info(actors)')}
        for column in ('last_name','first_name','english_name','gender','nickname','alt_names'):
            if column not in actor_columns:
                db.execute(f"ALTER TABLE actors ADD COLUMN {column} TEXT NOT NULL DEFAULT ''")
        if not db.execute("SELECT 1 FROM schema_meta WHERE key='actor_aliases_migrated'").fetchone():
            for actor in db.execute('SELECT id,english_name,nickname,alt_names FROM actors').fetchall():
                english=actor['english_name'] or ''
                nicknames=[]
                def take_nickname(match):
                    nicknames.append(match.group(1).strip())
                    return ''
                english=re.sub(r'[“"]([^“”"]+)[”"]',take_nickname,english)
                alternatives=[]
                def take_alternative(match):
                    alternatives.append(match.group(1).strip())
                    return ''
                english=re.sub(r'\(([^()]+)\)',take_alternative,english)
                def merge_alias(existing, additions):
                    return '; '.join(dict.fromkeys(part for part in [existing,*additions] if part))
                db.execute('UPDATE actors SET english_name=?,nickname=?,alt_names=? WHERE id=?',
                    (english.strip(' ,;'),merge_alias(actor['nickname'],nicknames),merge_alias(actor['alt_names'],alternatives),actor['id']))
            db.execute("INSERT INTO schema_meta(key,value) VALUES('actor_aliases_migrated','1')")
        for member in db.execute('SELECT id,name FROM cast_members WHERE actor_id IS NULL ORDER BY id').fetchall():
            name = str(member['name'] or '').strip()
            if not name: continue
            actor = db.execute('SELECT id FROM actors WHERE name=? COLLATE NOCASE',(name,)).fetchone()
            if actor:
                actor_id = actor['id']
            else:
                last_name,first_name=split_actor_name(name)
                actor_id = db.execute('INSERT INTO actors(name,last_name,first_name) VALUES(?,?,?)',(name,last_name,first_name)).lastrowid
            db.execute('UPDATE cast_members SET actor_id=? WHERE id=?',(actor_id,member['id']))
        if not db.execute("SELECT key FROM schema_meta WHERE key='actors_name_parts_migrated'").fetchone():
            for actor in db.execute("SELECT id,name FROM actors WHERE last_name='' AND first_name='' ").fetchall():
                last_name,first_name=split_actor_name(actor['name'])
                db.execute('UPDATE actors SET last_name=?,first_name=? WHERE id=?',(last_name,first_name,actor['id']))
            db.execute("INSERT INTO schema_meta(key,value) VALUES('actors_name_parts_migrated','1')")
        for actor in db.execute("SELECT id FROM actors WHERE gender='' ").fetchall():
            cast_gender=db.execute("SELECT gender,COUNT(*) AS uses FROM cast_members WHERE actor_id=? AND gender IN ('male','female') GROUP BY gender ORDER BY uses DESC LIMIT 1",(actor['id'],)).fetchone()
            if cast_gender: db.execute('UPDATE actors SET gender=? WHERE id=?',(cast_gender['gender'],actor['id']))
        db.execute('DROP INDEX IF EXISTS actors_name_unique')
        db.execute('CREATE INDEX IF NOT EXISTS cast_members_actor ON cast_members(actor_id)')
        for row in db.execute('SELECT id,cast_1,cast_2,cast_3,cast_4,cast_1_gender,cast_2_gender,cast_3_gender,cast_4_gender FROM dramas'):
            updates = {}
            for index in range(1,5):
                field = f'cast_{index}_gender'
                if not row[field]:
                    inferred = infer_cast_gender(row[f'cast_{index}'])
                    if inferred:
                        updates[field] = inferred
                        db.execute("UPDATE cast_members SET gender=? WHERE drama_id=? AND lower(name)=lower(?) AND gender=''",(inferred,row['id'],str(row[f'cast_{index}'] or '').strip().lower()))
            if updates:
                assignments = ','.join(f'{field}=?' for field in updates)
                db.execute(f'UPDATE dramas SET {assignments} WHERE id=?', (*updates.values(), row['id']))
        moment_sql = db.execute("SELECT sql FROM sqlite_master WHERE type='table' AND name='moments'").fetchone()['sql']
        if 'BETWEEN 1 AND 4' in moment_sql or 'episode INTEGER NOT NULL' in moment_sql:
            db.execute('DROP INDEX IF EXISTS moments_sort')
            db.execute('ALTER TABLE moments RENAME TO moments_old')
            old_moment_columns = {row['name'] for row in db.execute('PRAGMA table_info(moments_old)')}
            rewatch_column = 'rewatch_added' if 'rewatch_added' in old_moment_columns else '0'
            db.execute("""CREATE TABLE moments (
              id INTEGER PRIMARY KEY, drama_id INTEGER NOT NULL REFERENCES dramas(id) ON DELETE CASCADE,
              episode INTEGER, emoji TEXT NOT NULL, rating INTEGER NOT NULL CHECK(rating BETWEEN 0 AND 4),
              text TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')),
              rewatch_added INTEGER NOT NULL DEFAULT 0 CHECK(rewatch_added IN (0,1))
            )""")
            db.execute(f'INSERT INTO moments(id,drama_id,episode,emoji,rating,text,created_at,rewatch_added) SELECT id,drama_id,episode,emoji,rating,text,created_at,{rewatch_column} FROM moments_old')
            db.execute('DROP TABLE moments_old')
            db.execute('CREATE INDEX moments_sort ON moments(drama_id, id DESC)')
        moment_columns = {row['name'] for row in db.execute('PRAGMA table_info(moments)')}
        if 'rewatch_added' not in moment_columns:
            db.execute('ALTER TABLE moments ADD COLUMN rewatch_added INTEGER NOT NULL DEFAULT 0 CHECK(rewatch_added IN (0,1))')
        # Fold legacy plot points into the journal exactly once, preserving their timestamps.
        db.execute("""INSERT INTO moments(drama_id,episode,emoji,rating,text,created_at)
          SELECT drama_id,episode,'📖',0,text,created_at FROM plot_points ORDER BY id""")
        db.execute('DELETE FROM plot_points')
        db.execute("UPDATE moments SET emoji='🖐️' WHERE emoji='🔵'")
        db.execute("UPDATE moments SET emoji='💋' WHERE emoji IN ('❤️','👄')")
        db.execute("""CREATE TABLE IF NOT EXISTS moment_validation_reviews (
          moment_id INTEGER PRIMARY KEY REFERENCES moments(id) ON DELETE CASCADE,
          reviewed_at TEXT NOT NULL DEFAULT (datetime('now'))
        )""")


def rowdict(row):
    return dict(row) if row else None


def journal_dict(row):
    if not row:
        return None
    item = rowdict(row)
    item['label'] = f"{row['name']} {row['year']}"
    return item


def journal_for(db, journal_id):
    if journal_id is None:
        return None
    return journal_dict(db.execute('SELECT id,name,color,year FROM journals WHERE id=?',(journal_id,)).fetchone())


def journal_map(db):
    return {row['id']: journal_dict(row) for row in db.execute('SELECT id,name,color,year FROM journals ORDER BY year DESC,id DESC')}


def attach_journals(db, items):
    journals = journal_map(db)
    for item in items:
        item['journal'] = journals.get(item.get('journal_id'))
    return items


def latest_journal_id(db):
    row = db.execute('SELECT id FROM journals ORDER BY year DESC,id DESC LIMIT 1').fetchone()
    return row['id'] if row else None


def characters_for(db, drama_id):
    characters=[rowdict(row) for row in db.execute('SELECT * FROM characters WHERE drama_id=? ORDER BY sort_order,id',(drama_id,))]
    by_id={item['id']:item for item in characters}
    for item in characters:
        item['cast_member_ids']=[]
        item['cast_members']=[]
    for row in db.execute('SELECT cc.character_id,cm.id AS cast_member_id,cm.actor_id,cm.name,a.english_name FROM character_cast cc JOIN cast_members cm ON cm.id=cc.cast_member_id LEFT JOIN actors a ON a.id=cm.actor_id WHERE cm.drama_id=? ORDER BY cm.sort_order,cm.id',(drama_id,)):
        item=by_id.get(row['character_id'])
        if item:
            item['cast_member_ids'].append(row['cast_member_id'])
            item['cast_members'].append({'id':row['cast_member_id'],'actor_id':row['actor_id'],'name':row['name'],'english_name':row['english_name'] or ''})
    return characters


def checked_character_cast_ids(db, drama_id, values):
    if values is None: return []
    if not isinstance(values,list): raise ValueError('Choose cast members from this show.')
    result=[]
    for value in values:
        try: cast_id=int(value)
        except (TypeError,ValueError): raise ValueError('Choose valid cast members from this show.')
        if cast_id in result: continue
        if not db.execute('SELECT id FROM cast_members WHERE id=? AND drama_id=?',(cast_id,drama_id)).fetchone():
            raise ValueError('Choose cast members from this show.')
        result.append(cast_id)
    return result


def attach_character_names(db, members):
    by_id={member['id']:member for member in members}
    for member in members: member['characters']=[]
    if not by_id: return members
    placeholders=','.join('?' for _ in by_id)
    for row in db.execute(f'SELECT cc.cast_member_id,c.name FROM character_cast cc JOIN characters c ON c.id=cc.character_id WHERE cc.cast_member_id IN ({placeholders}) ORDER BY c.sort_order,c.id',tuple(by_id)):
        by_id[row['cast_member_id']]['characters'].append(row['name'])
    return members


def cast_for(db, drama_id):
    members=[cast_member_dict(row) for row in db.execute('SELECT cm.*,a.last_name,a.first_name,a.english_name,a.gender AS actor_gender FROM cast_members cm LEFT JOIN actors a ON a.id=cm.actor_id WHERE cm.drama_id=? ORDER BY cm.sort_order,cm.id',(drama_id,))]
    return attach_character_names(db,members)


def cast_map(db):
    result={}
    for row in db.execute('SELECT cm.*,a.last_name,a.first_name,a.english_name,a.gender AS actor_gender FROM cast_members cm LEFT JOIN actors a ON a.id=cm.actor_id ORDER BY cm.drama_id,cm.sort_order,cm.id'):
        result.setdefault(row['drama_id'],[]).append(cast_member_dict(row))
    for members in result.values(): attach_character_names(db,members)
    return result


def actors_for(db):
    actors=[rowdict(r) for r in db.execute('SELECT id,name,last_name,first_name,english_name,nickname,alt_names,gender FROM actors ORDER BY last_name COLLATE NOCASE,first_name COLLATE NOCASE,id')]
    by_id={actor['id']:actor for actor in actors}
    for actor in actors: actor['shows']=[]
    for row in db.execute('SELECT cm.actor_id,d.id,d.title,cm.role_type FROM cast_members cm JOIN dramas d ON d.id=cm.drama_id WHERE cm.actor_id IS NOT NULL GROUP BY cm.actor_id,d.id,cm.role_type ORDER BY d.title COLLATE NOCASE'):
        by_id[row['actor_id']]['shows'].append({'id':row['id'],'title':row['title'],'role_type':row['role_type']})
    return actors


def cast_member_dict(row):
    item=rowdict(row)
    if not item['gender']: item['gender']=item.get('actor_gender') or ''
    return item


def split_actor_name(name):
    parts=str(name or '').strip().split(None,1)
    return (parts[0],parts[1] if len(parts)>1 else '') if parts else ('','')


def attach_cast(db, items):
    cast = cast_map(db)
    for item in items:
        item['cast'] = cast.get(item['id'], [])
    return items


def sync_legacy_cast(db, drama_id):
    rows = db.execute('SELECT name,gender FROM cast_members WHERE drama_id=? ORDER BY sort_order,id LIMIT 4',(drama_id,)).fetchall()
    values = {}
    for index in range(1,5):
        row = rows[index-1] if index <= len(rows) else None
        values[f'cast_{index}'] = row['name'] if row else ''
        values[f'cast_{index}_gender'] = row['gender'] if row else ''
    assignments = ','.join(f'{field}=?' for field in values)
    db.execute(f'UPDATE dramas SET {assignments} WHERE id=?',(*values.values(),drama_id))


def remove_saved_poster(value):
    if not value or not value.startswith('/posters/'):
        return
    filename=value.rsplit('/',1)[-1]
    candidate=POSTER_DIR/filename
    if candidate.name==filename and candidate.parent.resolve()==POSTER_DIR.resolve() and candidate.is_file():
        candidate.unlink()


class Handler(BaseHTTPRequestHandler):
    def send_json(self, value, status=200):
        data = json.dumps(value, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(data)

    def body(self):
        length = int(self.headers.get('Content-Length', 0))
        return json.loads(self.rfile.read(length) or b'{}')

    def do_GET(self):
        path = urlparse(self.path).path
        if path == '/api/tmdb/search':
            query = dict(parse_qsl(urlparse(self.path).query)).get('query','').strip()[:120]
            token = tmdb_token()
            if not token: return self.send_json({'error':'Set TMDB_READ_ACCESS_TOKEN or add tmdb_token.txt in the project folder first.'},400)
            if not query: return self.send_json({'error':'Enter a show title first.'},400)
            try:
                payload=json.loads(tmdb_request('https://api.themoviedb.org/3/search/tv?'+urlencode({'query':query}), {'Authorization':'Bearer '+token,'Accept':'application/json'}, 2*1024*1024))
            except (URLError, ValueError, OSError):
                return self.send_json({'error':'TMDB search failed. Check the token and internet connection.'},502)
            results=[{'id':item['id'],'title':item.get('name',''),'original_title':item.get('original_name',''),'year':str(item.get('first_air_date') or '')[:4], 'poster_path':item['poster_path']} for item in payload.get('results',[]) if isinstance(item.get('id'),int) and re.fullmatch(r'/[A-Za-z0-9_.-]+',str(item.get('poster_path') or ''))]
            return self.send_json(results)
        if path == '/api/tmdb/posters':
            series_id=dict(parse_qsl(urlparse(self.path).query)).get('id','')
            token=tmdb_token()
            if not series_id.isdecimal(): return self.send_json({'error':'Invalid TMDB show ID.'},400)
            if not token: return self.send_json({'error':'Set the TMDB read access token first.'},400)
            try:
                payload=json.loads(tmdb_request(f'https://api.themoviedb.org/3/tv/{series_id}/images', {'Authorization':'Bearer '+token,'Accept':'application/json'}, 4*1024*1024))
            except (URLError, ValueError, OSError): return self.send_json({'error':'Could not load alternate TMDB posters.'},502)
            posters=[{'poster_path':p['file_path'],'language':p['iso_639_1']} for p in payload.get('posters',[]) if p.get('iso_639_1') in ('en','zh') and re.fullmatch(r'/[A-Za-z0-9_-]+\.(?:jpg|jpeg|png|webp)',str(p.get('file_path') or ''),re.IGNORECASE)]
            posters.sort(key=lambda poster: poster['language'] != 'en')
            return self.send_json(posters)
        if path == '/api/actors':
            with connect() as db:
                return self.send_json(actors_for(db))
        if path == '/api/validation':
            with connect() as db:
                rows = db.execute("""SELECT m.id,m.drama_id,d.title,d.slug,m.episode,m.emoji,m.text,m.created_at
                  FROM moments m JOIN dramas d ON d.id=m.drama_id
                  LEFT JOIN moment_validation_reviews r ON r.moment_id=m.id
                  WHERE r.moment_id IS NULL
                  ORDER BY d.title COLLATE NOCASE,(m.episode IS NULL),m.episode DESC,m.created_at DESC,m.id DESC""").fetchall()
            findings=[]
            for row in rows:
                suggestions=[{'label':label,'emoji':emoji} for label,emoji,pattern in MOMENT_CATEGORY_CHECKS
                             if row['emoji'] != emoji and pattern.search(row['text'])]
                if suggestions:
                    finding=rowdict(row)
                    finding['suggestions']=suggestions
                    findings.append(finding)
            return self.send_json(findings)
        if path == '/api/journals':
            with connect() as db:
                rows = db.execute('SELECT id,name,color,year FROM journals ORDER BY year DESC,id DESC').fetchall()
            return self.send_json([journal_dict(r) for r in rows])
        if path == '/api/dramas':
            with connect() as db:
                rows = db.execute("""SELECT d.*, (SELECT COUNT(*) FROM moments m WHERE m.drama_id=d.id) moment_count,
                  (SELECT COUNT(*) FROM characters c WHERE c.drama_id=d.id) character_count
                  FROM dramas d ORDER BY updated_at DESC, id DESC""").fetchall()
                items = attach_cast(db, attach_journals(db, [rowdict(r) for r in rows]))
            return self.send_json(items)
        if path.startswith('/api/dramas/'):
            try: drama_id = int(path.split('/')[3])
            except (ValueError, IndexError): return self.send_json({'error':'Not found'}, 404)
            with connect() as db:
                drama = db.execute('SELECT * FROM dramas WHERE id=?', (drama_id,)).fetchone()
                if not drama: return self.send_json({'error':'Not found'}, 404)
                result = rowdict(drama)
                result['journal'] = journal_for(db, drama['journal_id'])
                result['cast'] = cast_for(db, drama_id)
                result['characters'] = characters_for(db,drama_id)
                result['moments'] = [rowdict(r) for r in db.execute('SELECT * FROM moments WHERE drama_id=? ORDER BY (episode IS NULL) ASC, episode DESC, created_at DESC, id DESC', (drama_id,))]
                result['rewatch_source'] = None
                if drama['rewatch_of']:
                    source = db.execute('SELECT id,title,slug FROM dramas WHERE id=?', (drama['rewatch_of'],)).fetchone()
                    if source:
                        result['rewatch_source'] = rowdict(source)
                        inherited = db.execute("""SELECT * FROM moments
                          WHERE drama_id=? AND (episode IS NULL OR episode<=?)
                          ORDER BY (episode IS NULL) ASC, episode DESC, created_at DESC, id DESC""", (drama['rewatch_of'], drama['episode'])).fetchall()
                        for row in inherited:
                            item = rowdict(row)
                            item.update({'inherited': True, 'source_id': source['id'], 'source_title': source['title']})
                            result['moments'].append(item)
                result['progress_activity'] = [rowdict(r) for r in db.execute('SELECT * FROM progress_activity WHERE drama_id=? ORDER BY id DESC', (drama_id,))]
                result['journal_pages'] = [rowdict(r) for r in db.execute('SELECT * FROM journal_pages WHERE drama_id=? ORDER BY page_number IS NULL, page_number, id', (drama_id,))]
            return self.send_json(result)
        if path == '/api/journal-pages':
            with connect() as db:
                drama_id = dict(parse_qsl(urlparse(self.path).query)).get('drama_id','')
                if not drama_id.isdecimal(): return self.send_json({'error':'Invalid drama ID.'},400)
                rows = db.execute('SELECT * FROM journal_pages WHERE drama_id=? ORDER BY page_number IS NULL, page_number, id', (int(drama_id),)).fetchall()
            return self.send_json([rowdict(r) for r in rows])
        if path.startswith('/api/journal-pages/'):
            tail = path[len('/api/journal-pages/'):]
            if tail.endswith('/image'):
                try: page_id = int(tail[:-6])
                except ValueError: return self.send_json({'error':'Not found'},404)
                with connect() as db:
                    page = db.execute('SELECT * FROM journal_pages WHERE id=?', (page_id,)).fetchone()
                    if not page: return self.send_json({'error':'Not found'},404)
                    filename = page['image_file']
                    journal_path = JOURNALS_DIR / filename
                    content_type={'jpg':'image/jpeg','jpeg':'image/jpeg','png':'image/png','webp':'image/webp','gif':'image/gif','heic':'image/heic','heif':'image/heif'}.get(journal_path.suffix.lower().lstrip('.'))
                    if not content_type or page['image_file']!=filename or journal_path.parent.resolve()!=JOURNALS_DIR.resolve() or not journal_path.is_file():
                        return self.send_json({'error':'Not found'},404)
                    data=journal_path.read_bytes()
                    self.send_response(200);self.send_header('Content-Type',content_type);self.send_header('Content-Length',str(len(data)));self.send_header('Cache-Control','public, max-age=86400');self.send_header('X-Content-Type-Options','nosniff');self.end_headers();return self.wfile.write(data)
            else:
                try: page_id = int(tail)
                except ValueError: return self.send_json({'error':'Not found'},404)
                with connect() as db:
                    page = db.execute('SELECT * FROM journal_pages WHERE id=?', (page_id,)).fetchone()
                return self.send_json(rowdict(page) if page else {'error':'Not found'}, 200 if page else 404)
        if path == '/' or path == '/index.html':
            data = (ROOT / 'tracker.html').read_bytes()
            self.send_response(200); self.send_header('Content-Type','text/html; charset=utf-8'); self.send_header('Content-Length',str(len(data))); self.end_headers(); return self.wfile.write(data)
        if re.fullmatch(r'/[a-z0-9]+(?:-[a-z0-9]+)*(?:/(?:tracking|summary))?/?', path):
            data = (ROOT / 'tracker.html').read_bytes()
            self.send_response(200); self.send_header('Content-Type','text/html; charset=utf-8'); self.send_header('Content-Length',str(len(data))); self.end_headers(); return self.wfile.write(data)
        if path == '/style.css' or path == '/app.js':
            data = (ROOT / path.lstrip('/')).read_bytes()
            self.send_response(200); self.send_header('Content-Type','text/css; charset=utf-8' if path.endswith('.css') else 'text/javascript; charset=utf-8'); self.send_header('Content-Length',str(len(data))); self.end_headers(); return self.wfile.write(data)
        if path.startswith('/posters/'):
            filename=path.rsplit('/',1)[-1]
            poster_path=POSTER_DIR / filename
            content_type={'jpg':'image/jpeg','png':'image/png','webp':'image/webp','gif':'image/gif','heic':'image/heic','heif':'image/heif'}.get(poster_path.suffix.lower().lstrip('.'))
            if not content_type or poster_path.name!=filename or poster_path.parent.resolve()!=POSTER_DIR.resolve() or not poster_path.is_file():
                return self.send_json({'error':'Not found'},404)
            data=poster_path.read_bytes()
            self.send_response(200);self.send_header('Content-Type',content_type);self.send_header('Content-Length',str(len(data)));self.send_header('Cache-Control','public, max-age=86400');self.send_header('X-Content-Type-Options','nosniff');self.end_headers();return self.wfile.write(data)
        self.send_json({'error':'Not found'}, 404)

    def do_POST(self):
        path = urlparse(self.path).path
        data = self.body()
        if path == '/api/actors':
            last_name=str(data.get('last_name') or '').strip()
            first_name=str(data.get('first_name') or '').strip()
            english_name=str(data.get('english_name') or '').strip()
            nickname=str(data.get('nickname') or '').strip()
            alt_names=str(data.get('alt_names') or '').strip()
            gender=str(data.get('gender') or '').strip().lower()
            name=' '.join(part for part in (last_name,first_name) if part)
            if not name: return self.send_json({'error':'Enter a last name or first name.'},400)
            if max(len(last_name),len(first_name))>100 or max(len(english_name),len(nickname),len(alt_names))>120:
                return self.send_json({'error':'Name fields exceed the allowed length.'},400)
            if gender not in ('','male','female'): return self.send_json({'error':'Invalid gender.'},400)
            with connect() as db:
                cur=db.execute('INSERT INTO actors(name,last_name,first_name,english_name,nickname,alt_names,gender) VALUES(?,?,?,?,?,?,?)',
                    (name,last_name,first_name,english_name,nickname,alt_names,gender))
                return self.send_json({'id':cur.lastrowid},201)
        validation_parts=path.strip('/').split('/')
        if len(validation_parts)==4 and validation_parts[:2]==['api','validation'] and validation_parts[3]=='reviewed':
            try: moment_id=int(validation_parts[2])
            except ValueError: return self.send_json({'error':'Moment not found.'},404)
            with connect() as db:
                if not db.execute('SELECT id FROM moments WHERE id=?',(moment_id,)).fetchone():
                    return self.send_json({'error':'Moment not found.'},404)
                db.execute('INSERT OR IGNORE INTO moment_validation_reviews(moment_id) VALUES(?)',(moment_id,))
            return self.send_json({'ok':True})
        if path == '/api/journals':
            name = str(data.get('color','')).strip()
            if name not in JOURNAL_COLORS: return self.send_json({'error':'Choose a journal color from the list.'},400)
            try: year = int(data.get('year'))
            except (TypeError,ValueError): return self.send_json({'error':'Journal year must be a year.'},400)
            if year not in range(1900, date.today().year + 2):
                return self.send_json({'error':f'Journal year must be between 1900 and {date.today().year + 1}.'},400)
            with connect() as db:
                if db.execute('SELECT id FROM journals WHERE lower(name)=lower(?) AND year=?',(name,year)).fetchone():
                    return self.send_json({'error':'That journal already exists.'},400)
                position = db.execute('SELECT coalesce(max(sort_order),0)+1 AS next FROM journals').fetchone()['next']
                cur = db.execute('INSERT INTO journals(name,color,year,sort_order) VALUES(?,?,?,?)',(name,JOURNAL_COLORS[name],year,position))
                return self.send_json(journal_dict(db.execute('SELECT id,name,color,year FROM journals WHERE id=?',(cur.lastrowid,)).fetchone()),201)
        with connect() as db:
            parts = urlparse(self.path).path.strip('/').split('/')
            if len(parts)==6 and parts[:2]==['api','dramas'] and parts[3]=='characters' and parts[5]=='move':
                try: did,character_id=int(parts[2]),int(parts[4])
                except ValueError: return self.send_json({'error':'Not found'},404)
                direction=data.get('direction')
                if direction not in ('up','down'): return self.send_json({'error':'Choose up or down.'},400)
                ids=[row['id'] for row in db.execute('SELECT id FROM characters WHERE drama_id=? ORDER BY sort_order,id',(did,))]
                if character_id not in ids: return self.send_json({'error':'Character not found.'},404)
                old=ids.index(character_id); new=max(0,min(len(ids)-1,old+(-1 if direction=='up' else 1)))
                ids[old],ids[new]=ids[new],ids[old]
                for position,item_id in enumerate(ids): db.execute('UPDATE characters SET sort_order=? WHERE id=?',(position,item_id))
                db.execute("UPDATE dramas SET updated_at=strftime('%Y-%m-%d %H:%M:%f','now') WHERE id=?",(did,))
                return self.send_json({'ok':True})
            if path == '/api/dramas':
                title = str(data.get('title','')).strip()
                if not title: return self.send_json({'error':'Please enter a title.'}, 400)
                try: episode_count=int(data.get('episode_count'))
                except (TypeError,ValueError): return self.send_json({'error':'Enter the total number of episodes.'},400)
                if episode_count not in range(1,10000): return self.send_json({'error':'Episode count must be between 1 and 9999.'},400)
                release_year = date.today().year
                if 'release_year' in data:
                    try: release_year = int(data.get('release_year'))
                    except (TypeError,ValueError): return self.send_json({'error':'Release year must be a year.'},400)
                    if release_year not in range(1900, date.today().year + 2):
                        return self.send_json({'error':f'Release year must be between 1900 and {date.today().year + 1}.'},400)
                genre = str(data.get('genre','')).strip()
                if genre and genre not in GENRES:
                    return self.send_json({'error':'Choose a valid genre.'},400)
                url = str(data.get('url','')).strip()
                if url and urlparse(url).scheme not in ('http','https'):
                    return self.send_json({'error':'Drama links must start with http:// or https://.'},400)
                start_date = str(data.get('watch_start_date','')).strip()
                if start_date:
                    try: start_date = date.fromisoformat(start_date).isoformat()
                    except ValueError: return self.send_json({'error':'Enter the start date in YYYY-MM-DD format.'},400)
                else:
                    start_date = date.today().isoformat()
                used = {row['color_theme'] for row in db.execute('SELECT color_theme FROM dramas')}
                available = [theme for theme in range(THEME_COUNT) if theme not in used]
                theme = random.choice(available or list(range(THEME_COUNT)))
                journal_id = latest_journal_id(db)
                slug = unique_drama_slug(db, title)
                cur = db.execute("INSERT INTO dramas(title,slug,url,color_theme,episode_count,watch_start_date,release_year,genre,journal_id) VALUES(?,?,?,?,?,?,?,?,?)", (title, slug, url, theme, episode_count, start_date, release_year, genre, journal_id))
                return self.send_json(rowdict(db.execute('SELECT * FROM dramas WHERE id=?',(cur.lastrowid,)).fetchone()), 201)
            parts = path.strip('/').split('/')
            if len(parts) == 4 and parts[0] == 'api' and parts[1] == 'dramas':
                try: did = int(parts[2])
                except ValueError: return self.send_json({'error':'Not found'},404)
                if not db.execute('SELECT id FROM dramas WHERE id=?',(did,)).fetchone(): return self.send_json({'error':'Not found'},404)
                kind = parts[3]
                if kind == 'tmdb-poster':
                    image_path=str(data.get('poster_path') or '')
                    if not re.fullmatch(r'/[A-Za-z0-9_-]+\.(?:jpg|jpeg|png|webp)',image_path,re.IGNORECASE):
                        return self.send_json({'error':'Invalid TMDB poster.'},400)
                    try: image=tmdb_request('https://image.tmdb.org/t/p/w780'+image_path)
                    except (URLError, ValueError, OSError): return self.send_json({'error':'Could not download the TMDB poster.'},502)
                    extension=image_path.rsplit('.',1)[1].lower()
                    signatures={'jpg':image.startswith(b'\xff\xd8\xff'),'jpeg':image.startswith(b'\xff\xd8\xff'),'png':image.startswith(b'\x89PNG\r\n\x1a\n'),'webp':image.startswith(b'RIFF') and image[8:12]==b'WEBP'}
                    if not signatures[extension]: return self.send_json({'error':'TMDB did not return a supported image.'},502)
                    POSTER_DIR.mkdir(parents=True,exist_ok=True)
                    filename=f'drama_{did}_{secrets.token_hex(10)}.{extension}'
                    (POSTER_DIR/filename).write_bytes(image)
                    previous=db.execute('SELECT poster_file FROM dramas WHERE id=?',(did,)).fetchone()['poster_file']
                    poster_file='/posters/'+filename
                    db.execute("UPDATE dramas SET poster_file=?,poster_url='',updated_at=strftime('%Y-%m-%d %H:%M:%f','now') WHERE id=?",(poster_file,did))
                    remove_saved_poster(previous)
                    return self.send_json({'poster_file':poster_file})
                if kind == 'poster-upload':
                    content_type=str(data.get('content_type','')).lower().split(';',1)[0].strip()
                    filename_hint=str(data.get('filename','')).lower()
                    if content_type not in POSTER_TYPES:
                        extension_hint=filename_hint.rsplit('.',1)[-1] if '.' in filename_hint else ''
                        content_type={'jpg':'image/jpeg','jpeg':'image/jpeg','png':'image/png','webp':'image/webp','gif':'image/gif','heic':'image/heic','heif':'image/heif'}.get(extension_hint,'')
                    extension=POSTER_TYPES.get(content_type)
                    if not extension: return self.send_json({'error':'Choose a JPEG, PNG, WebP, GIF, HEIC, or HEIF image.'},400)
                    try: image_bytes=base64.b64decode(data.get('data',''),validate=True)
                    except (binascii.Error,ValueError,TypeError): return self.send_json({'error':'The poster image could not be read.'},400)
                    if not image_bytes or len(image_bytes)>MAX_POSTER_BYTES: return self.send_json({'error':'Poster images must be 8 MB or smaller.'},400)
                    heif_brands=(b'heic',b'heix',b'hevc',b'hevx',b'mif1',b'msf1')
                    signatures={'image/jpeg':image_bytes.startswith(b'\xff\xd8\xff'),'image/png':image_bytes.startswith(b'\x89PNG\r\n\x1a\n'),'image/gif':image_bytes.startswith((b'GIF87a',b'GIF89a')),'image/webp':len(image_bytes)>=12 and image_bytes.startswith(b'RIFF') and image_bytes[8:12]==b'WEBP','image/heic':len(image_bytes)>=12 and image_bytes[4:8]==b'ftyp' and image_bytes[8:12] in heif_brands,'image/heif':len(image_bytes)>=12 and image_bytes[4:8]==b'ftyp' and image_bytes[8:12] in heif_brands}
                    if not signatures[content_type]: return self.send_json({'error':'The selected file does not match its image type.'},400)
                    POSTER_DIR.mkdir(parents=True,exist_ok=True)
                    stored_name=f'drama_{did}_{secrets.token_hex(10)}.{extension}'
                    (POSTER_DIR/stored_name).write_bytes(image_bytes)
                    poster_file=f'/posters/{stored_name}'
                    previous=db.execute('SELECT poster_file FROM dramas WHERE id=?',(did,)).fetchone()['poster_file']
                    db.execute("UPDATE dramas SET poster_file=?,poster_url='',updated_at=strftime('%Y-%m-%d %H:%M:%f','now') WHERE id=?",(poster_file,did))
                    remove_saved_poster(previous)
                    return self.send_json({'poster_file':poster_file})
                if kind == 'journal-pages':
                    content_type=str(data.get('content_type','')).lower().split(';',1)[0].strip()
                    filename_hint=str(data.get('filename','')).lower()
                    if content_type not in POSTER_TYPES:
                        extension_hint=filename_hint.rsplit('.',1)[-1] if '.' in filename_hint else ''
                        content_type={'jpg':'image/jpeg','jpeg':'image/jpeg','png':'image/png','webp':'image/webp','gif':'image/gif','heic':'image/heic','heif':'image/heif'}.get(extension_hint,'')
                    extension=POSTER_TYPES.get(content_type)
                    if not extension: return self.send_json({'error':'Choose a JPEG, PNG, WebP, GIF, HEIC, or HEIF image.'},400)
                    try: image_bytes=base64.b64decode(data.get('data',''),validate=True)
                    except (binascii.Error,ValueError,TypeError): return self.send_json({'error':'The journal page image could not be read.'},400)
                    if not image_bytes or len(image_bytes)>MAX_POSTER_BYTES: return self.send_json({'error':'Journal page images must be 8 MB or smaller.'},400)
                    heif_brands=(b'heic',b'heix',b'hevc',b'hevx',b'mif1',b'msf1')
                    signatures={'image/jpeg':image_bytes.startswith(b'\xff\xd8\xff'),'image/png':image_bytes.startswith(b'\x89PNG\r\n\x1a\n'),'image/gif':image_bytes.startswith((b'GIF87a',b'GIF89a')),'image/webp':len(image_bytes)>=12 and image_bytes.startswith(b'RIFF') and image_bytes[8:12]==b'WEBP','image/heic':len(image_bytes)>=12 and image_bytes[4:8]==b'ftyp' and image_bytes[8:12] in heif_brands,'image/heif':len(image_bytes)>=12 and image_bytes[4:8]==b'ftyp' and image_bytes[8:12] in heif_brands}
                    if not signatures[content_type]: return self.send_json({'error':'The selected file does not match its image type.'},400)
                    caption=str(data.get('caption','') or '').strip()[:200]
                    page_number=data.get('page_number')
                    if page_number not in (None,''):
                        try: page_number=int(page_number)
                        except (TypeError,ValueError): return self.send_json({'error':'Page number must be a number.'},400)
                    JOURNALS_DIR.mkdir(parents=True,exist_ok=True)
                    stored_name=f'journal_{did}_{secrets.token_hex(10)}.{extension}'
                    (JOURNALS_DIR/stored_name).write_bytes(image_bytes)
                    cur = db.execute('INSERT INTO journal_pages(drama_id,image_file,caption,page_number) VALUES(?,?,?,?)',(did,stored_name,caption,page_number))
                    page_id=cur.lastrowid
                    db.execute("UPDATE dramas SET updated_at=strftime('%Y-%m-%d %H:%M:%f','now') WHERE id=?",(did,))
                    return self.send_json({'id':page_id,'image_file':stored_name,'caption':caption,'page_number':page_number},201)
                if kind == 'theme':
                    try: theme = int(data.get('color_theme'))
                    except (TypeError, ValueError): return self.send_json({'error':'Invalid color theme.'},400)
                    if theme not in range(THEME_COUNT): return self.send_json({'error':'Invalid color theme.'},400)
                    db.execute("UPDATE dramas SET color_theme=? WHERE id=?",(theme,did))
                    return self.send_json({'color_theme':theme})
                if kind == 'episode':
                    episode = max(0, int(data.get('episode',0)))
                    previous = db.execute('SELECT episode FROM dramas WHERE id=?',(did,)).fetchone()['episode']
                    db.execute("UPDATE dramas SET episode=?,updated_at=strftime('%Y-%m-%d %H:%M:%f','now') WHERE id=?",(episode,did))
                    if episode != previous:
                        db.execute('INSERT INTO progress_activity(drama_id) VALUES(?)',(did,))
                    return self.send_json({'episode':episode})
                if kind == 'rewatch':
                    source = db.execute('SELECT * FROM dramas WHERE id=?',(did,)).fetchone()
                    title = str(data.get('title') or source['title']).strip()
                    if not title or len(title)>120: return self.send_json({'error':'Enter a rewatch name of 120 characters or fewer.'},400)
                    start_date = parse_date(data.get('watch_start_date'), date.today().isoformat())
                    if start_date is None: return self.send_json({'error':'Enter the start date in YYYY-MM-DD format.'},400)
                    end_raw = data.get('watch_end_date','')
                    end_date = parse_date(end_raw)
                    if end_raw and end_date is None: return self.send_json({'error':'Enter the end date in YYYY-MM-DD format.'},400)
                    score_raw = data.get('show_score')
                    score_value = None
                    if score_raw not in (None,''):
                        try: score_value = round(float(score_raw),1)
                        except (TypeError,ValueError): return self.send_json({'error':'Choose a rating from 0.0 to 10.0.'},400)
                        if not 0 <= score_value <= 10: return self.send_json({'error':'Choose a rating from 0.0 to 10.0.'},400)
                        if end_date is None: end_date = date.today().isoformat()
                    group_value = parse_bool(data.get('group_watch'),0)
                    if group_value is None: return self.send_json({'error':'Group watch must be true or false.'},400)
                    try: episode = max(0,int(data.get('episode',0)))
                    except (TypeError,ValueError): return self.send_json({'error':'Episode must be a number.'},400)
                    journal_id = data.get('journal_id')
                    if journal_id in (None,''):
                        journal_id = latest_journal_id(db)
                    else:
                        try: journal_id = int(journal_id)
                        except (TypeError,ValueError): return self.send_json({'error':'Choose a valid journal.'},400)
                        if not db.execute('SELECT id FROM journals WHERE id=?',(journal_id,)).fetchone():
                            return self.send_json({'error':'Choose a valid journal.'},400)
                    copied = ('url','color_theme','episode_count','release_year','genre','notes','cast_1','cast_2','cast_3','cast_4','cast_1_gender','cast_2_gender','cast_3_gender','cast_4_gender','poster_url','mini')
                    values = {column: source[column] for column in copied}
                    values.update({'title':title,'slug':unique_drama_slug(db, title),'episode':episode,'show_score':score_value,
                      'completed_at':f'{end_date} 00:00:00.000' if score_value is not None else None,
                      'watch_start_date':start_date,'watch_end_date':end_date,
                      'rewatch':1,'group_watch':group_value,'rewatch_of':did,'journal_id':journal_id})
                    columns = list(values)
                    cur = db.execute(f"INSERT INTO dramas({','.join(columns)}) VALUES({','.join('?' for _ in columns)})", [values[column] for column in columns])
                    new_id = cur.lastrowid
                    cloned_cast_by_id={}
                    for member in cast_for(db, did):
                        cloned_id=db.execute('INSERT INTO cast_members(drama_id,name,gender,in_summary,in_journal,sort_order,actor_id,role_type,photo_size) VALUES(?,?,?,?,?,?,?,?,?)',(new_id,member['name'],member['gender'],member['in_summary'],member['in_journal'],member['sort_order'],member['actor_id'],member['role_type'],member['photo_size'])).lastrowid
                        cloned_cast_by_id[member['id']]=cloned_id
                    for character in characters_for(db,did):
                        cloned_character_id=db.execute('INSERT INTO characters(drama_id,short_form,name,notes,sort_order) VALUES(?,?,?,?,?)',(new_id,character['short_form'],character['name'],character['notes'],character['sort_order'])).lastrowid
                        for old_cast_id in character['cast_member_ids']:
                            cloned_cast_id=cloned_cast_by_id.get(old_cast_id)
                            if cloned_cast_id: db.execute('INSERT INTO character_cast(character_id,cast_member_id) VALUES(?,?)',(cloned_character_id,cloned_cast_id))
                    sync_legacy_cast(db, new_id)
                    return self.send_json(rowdict(db.execute('SELECT * FROM dramas WHERE id=?',(new_id,)).fetchone()), 201)
                if kind in ('characters','plot_points'):
                    value = str(data.get('name' if kind == 'characters' else 'text','')).strip()
                    if not value: return self.send_json({'error':'Please enter some text.'},400)
                    if kind == 'plot_points':
                        current = db.execute('SELECT episode FROM dramas WHERE id=?',(did,)).fetchone()['episode']
                        episode = max(0, int(data.get('episode',current)))
                        db.execute('INSERT INTO plot_points(drama_id,text,episode) VALUES(?,?,?)',(did,value,episode))
                    else:
                        short_form=str(data.get('short_form','')).strip()
                        notes=str(data.get('notes','')).strip()
                        if len(short_form)>4: return self.send_json({'error':'Short form must be 4 characters or fewer.'},400)
                        try: cast_ids=checked_character_cast_ids(db,did,data.get('cast_member_ids',[]))
                        except ValueError as error: return self.send_json({'error':str(error)},400)
                        position=db.execute('SELECT coalesce(max(sort_order),-1)+1 AS next FROM characters WHERE drama_id=?',(did,)).fetchone()['next']
                        character_id=db.execute('INSERT INTO characters(drama_id,short_form,name,notes,sort_order) VALUES(?,?,?,?,?)',(did,short_form,value,notes,position)).lastrowid
                        db.executemany('INSERT INTO character_cast(character_id,cast_member_id) VALUES(?,?)',[(character_id,cast_id) for cast_id in cast_ids])
                    db.execute("UPDATE dramas SET updated_at=strftime('%Y-%m-%d %H:%M:%f','now') WHERE id=?",(did,))
                    return self.send_json({'ok':True},201)
                if kind == 'moments':
                    text = str(data.get('text','')).strip(); emoji = str(data.get('emoji','📖'))
                    rating = int(data.get('rating',0))
                    if not text: return self.send_json({'error':'Please add a note.'},400)
                    if emoji not in ('📖','💋','🦋','💍','🖐️','⚔️','💀','💧','💭','📄','boxed-t') or rating not in range(0,5): return self.send_json({'error':'Invalid selection.'},400)
                    drama = db.execute('SELECT episode,rewatch_of FROM dramas WHERE id=?',(did,)).fetchone()
                    ep = None if emoji == '📄' else max(0, int(data.get('episode',drama['episode'])))
                    rewatch_added = parse_bool(data.get('rewatch_added'))
                    if rewatch_added is None: return self.send_json({'error':'Rewatch marker must be true or false.'},400)
                    if 'rewatch_added' not in data: rewatch_added = 1 if drama['rewatch_of'] else 0
                    db.execute('INSERT INTO moments(drama_id,episode,emoji,rating,text,rewatch_added) VALUES(?,?,?,?,?,?)',(did,ep,emoji,rating,text,rewatch_added))
                    db.execute("UPDATE dramas SET updated_at=strftime('%Y-%m-%d %H:%M:%f','now') WHERE id=?",(did,))
                    return self.send_json({'ok':True},201)
        return self.send_json({'error':'Not found'},404)

    def do_DELETE(self):
        parts = urlparse(self.path).path.strip('/').split('/')
        if parts[:2] != ['api','dramas']: return self.send_json({'error':'Not found'},404)
        try: did = int(parts[2])
        except (ValueError, IndexError): return self.send_json({'error':'Not found'},404)
        with connect() as db:
            if len(parts) == 3:
                poster=db.execute('SELECT poster_file FROM dramas WHERE id=?',(did,)).fetchone()
                db.execute('DELETE FROM dramas WHERE id=?',(did,))
                if poster: remove_saved_poster(poster['poster_file'])
                return self.send_json({'ok':True})
            if len(parts) == 5:
                table = {'characters':'characters','plot_points':'plot_points','moments':'moments','journal-pages':'journal_pages'}.get(parts[3])
                try: item_id = int(parts[4])
                except ValueError: return self.send_json({'error':'Not found'},404)
                if not table: return self.send_json({'error':'Not found'},404)
                if table=='journal_pages':
                    page=db.execute('SELECT image_file FROM journal_pages WHERE id=? AND drama_id=?',(item_id,did)).fetchone()
                    if not page: return self.send_json({'error':'Not found'},404)
                    filename=page['image_file']
                    journal_path=JOURNALS_DIR / filename
                    if journal_path.name==filename and journal_path.parent.resolve()==JOURNALS_DIR.resolve() and journal_path.is_file():
                        journal_path.unlink()
                db.execute(f'DELETE FROM {table} WHERE id=? AND drama_id=?',(item_id,did))
                db.execute("UPDATE dramas SET updated_at=strftime('%Y-%m-%d %H:%M:%f','now') WHERE id=?",(did,))
                return self.send_json({'ok':True})
        return self.send_json({'error':'Not found'},404)

    def do_PUT(self):
        parts = urlparse(self.path).path.strip('/').split('/')
        if parts == ['api','actors']:
            data = self.body()
            entries = data.get('actors')
            if not isinstance(entries,list): return self.send_json({'error':'Actors must be a list.'},400)
            cleaned=[]; seen_ids=set()
            for entry in entries:
                if not isinstance(entry,dict): return self.send_json({'error':'Invalid actor entry.'},400)
                try: actor_id=int(entry.get('id'))
                except (TypeError,ValueError): return self.send_json({'error':'Invalid actor.'},400)
                if actor_id in seen_ids: return self.send_json({'error':'Each actor can only appear once.'},400)
                seen_ids.add(actor_id)
                last_name=str(entry.get('last_name') or '').strip()
                first_name=str(entry.get('first_name') or '').strip()
                english_name=str(entry.get('english_name') or '').strip()
                nickname=str(entry.get('nickname') or '').strip()
                alt_names=str(entry.get('alt_names') or '').strip()
                name=' '.join(part for part in (last_name,first_name) if part)
                if not name: return self.send_json({'error':'Enter a last name or a first name for each actor.'},400)
                if len(last_name)>100 or len(first_name)>100 or max(len(english_name),len(nickname),len(alt_names))>120:
                    return self.send_json({'error':'Actor names must be 100 characters or fewer and English names 120 characters or fewer.'},400)
                gender=str(entry.get('gender') or '').strip().lower()
                if gender not in ('','male','female'): return self.send_json({'error':'Gender must be male, female, or blank.'},400)
                cleaned.append((actor_id,name,last_name,first_name,english_name,nickname,alt_names,gender))
            with connect() as db:
                all_actors={row['id']:row['name'] for row in db.execute('SELECT id,name FROM actors')}
                if any(actor_id not in all_actors for actor_id, *_ in cleaned):
                    return self.send_json({'error':'One or more actors could not be found.'},404)
                for actor_id, *_ in cleaned:
                    db.execute('UPDATE actors SET name=? WHERE id=?',(f'__actor_update_{actor_id}_{secrets.token_hex(8)}__',actor_id))
                affected=set()
                for actor_id,name,last_name,first_name,english_name,nickname,alt_names,gender in cleaned:
                    db.execute('UPDATE actors SET name=?,last_name=?,first_name=?,english_name=?,nickname=?,alt_names=?,gender=? WHERE id=?',(name,last_name,first_name,english_name,nickname,alt_names,gender,actor_id))
                    db.execute('UPDATE cast_members SET name=? WHERE actor_id=?',(name,actor_id))
                    db.execute('UPDATE cast_members SET gender=? WHERE actor_id=?',(gender,actor_id))
                    affected.update(row['drama_id'] for row in db.execute('SELECT DISTINCT drama_id FROM cast_members WHERE actor_id=?',(actor_id,)))
                for drama_id in affected: sync_legacy_cast(db,drama_id)
                return self.send_json(actors_for(db))
        if len(parts) == 3 and parts[:2] == ['api','dramas']:
            try: did = int(parts[2])
            except ValueError: return self.send_json({'error':'Not found'},404)
            data = self.body()
            title_value = None
            if 'title' in data:
                title_value = str(data.get('title','')).strip()
                if not title_value: return self.send_json({'error':'Please enter a show name.'},400)
            text_updates = {}
            if 'journal_space' in data:
                space=str(data.get('journal_space') or '')
                if space not in ('','2 pages','1 page','half page','quarter page','3/4 page'):
                    return self.send_json({'error':'Choose a valid journal space.'},400)
                text_updates['journal_space']=space
            for field, limit in (('genre',100),('notes',1000),('cast_1',100),('cast_2',100),('cast_3',100),('cast_4',100)):
                if field in data:
                    value=str(data.get(field) or '').strip()
                    if len(value)>limit: return self.send_json({'error':f'{field.replace("_", " ").title()} must be {limit} characters or fewer.'},400)
                    if field == 'genre' and value and value not in GENRES:
                        return self.send_json({'error':'Choose a valid genre.'},400)
                    text_updates[field]=value
            for index in range(1,5):
                name_field=f'cast_{index}'
                field=f'cast_{index}_gender'
                value=str(data.get(field) or '').strip().lower()
                if value and value not in ('male','female'):
                    return self.send_json({'error':'Cast gender must be male, female, or blank.'},400)
                if f'cast_{index}' in data and not value:
                    value=infer_cast_gender(str(data.get(f'cast_{index}') or ''))
                if field in data or f'cast_{index}' in data:
                    text_updates[field]=value
            if 'poster_url' in data:
                poster_url=str(data.get('poster_url') or '').strip()
                if len(poster_url)>1000: return self.send_json({'error':'Poster image link must be 1000 characters or fewer.'},400)
                if poster_url:
                    parsed=urlparse(poster_url)
                    if parsed.scheme not in ('http','https') or not parsed.netloc: return self.send_json({'error':'Enter a valid http or https poster image link.'},400)
                text_updates['poster_url']=poster_url
                text_updates['poster_file']=''
            watch_dates = {}
            for field in ('watch_start_date','watch_end_date'):
                if field in data:
                    value=str(data.get(field) or '').strip()
                    if value:
                        try: value=date.fromisoformat(value).isoformat()
                        except ValueError: return self.send_json({'error':'Enter dates in YYYY-MM-DD format.'},400)
                    else:
                        value=None
                    watch_dates[field]=value
            dropped_value = None
            if 'dropped' in data:
                raw = data.get('dropped')
                if isinstance(raw, str):
                    raw = raw.strip().lower() in ('1','true','yes')
                dropped_value = 1 if raw else 0
            flag_values = {}
            for field in ('rewatch','group_watch','mini'):
                if field not in data:
                    continue
                value = parse_bool(data.get(field))
                if value is None: return self.send_json({'error':'Rewatch, group watch, and mini tags must be true or false.'},400)
                flag_values[field] = value
            journal_id_value = None
            if 'journal_id' in data:
                raw = data.get('journal_id')
                if raw in (None,''):
                    journal_id_value = None
                else:
                    try: journal_id_value = int(raw)
                    except (TypeError,ValueError): return self.send_json({'error':'Choose a valid journal.'},400)
            release_year_value = None
            if 'release_year' in data:
                try: release_year_value = int(data.get('release_year'))
                except (TypeError,ValueError): return self.send_json({'error':'Release year must be a year.'},400)
                if release_year_value not in range(1900, date.today().year + 2):
                    return self.send_json({'error':f'Release year must be between 1900 and {date.today().year + 1}.'},400)
            episode_count_value = None
            if 'episode_count' in data:
                episode_count_value=data.get('episode_count')
                if episode_count_value is not None:
                    try: episode_count_value=int(episode_count_value)
                    except (TypeError,ValueError): return self.send_json({'error':'Episode count must be between 1 and 9999.'},400)
                    if episode_count_value not in range(1,10000): return self.send_json({'error':'Episode count must be between 1 and 9999.'},400)
            score_value = None
            if 'show_score' in data:
                score_value = data.get('show_score')
                if score_value is not None:
                    try: score_value = round(float(score_value),1)
                    except (TypeError,ValueError): return self.send_json({'error':'Choose a rating from 0.0 to 10.0.'},400)
                    if not 0 <= score_value <= 10: return self.send_json({'error':'Choose a rating from 0.0 to 10.0.'},400)
            category_values = {}
            for column in ('romance_rating','butterfly_rating','action_rating','angry_rating','character_rating','plot_rating','visuals_rating','humour_rating','angst_rating'):
                if column in data:
                    try: value = int(data[column])
                    except (TypeError,ValueError): return self.send_json({'error':'Category ratings must be from 0 to 4.'},400)
                    if value not in range(0,5): return self.send_json({'error':'Category ratings must be from 0 to 4.'},400)
                    category_values[column] = value
            with connect() as db:
                if not db.execute('SELECT id FROM dramas WHERE id=?',(did,)).fetchone():
                    return self.send_json({'error':'Drama not found.'},404)
                previous_poster=db.execute('SELECT poster_file FROM dramas WHERE id=?',(did,)).fetchone()['poster_file'] if 'poster_url' in data else ''
                if 'journal_id' in data:
                    if journal_id_value is not None and not db.execute('SELECT id FROM journals WHERE id=?',(journal_id_value,)).fetchone():
                        return self.send_json({'error':'Choose a valid journal.'},400)
                    db.execute("UPDATE dramas SET journal_id=?,updated_at=strftime('%Y-%m-%d %H:%M:%f','now') WHERE id=?",(journal_id_value,did))
                if title_value is not None:
                    db.execute("UPDATE dramas SET title=?,updated_at=strftime('%Y-%m-%d %H:%M:%f','now') WHERE id=?",(title_value,did))
                if text_updates:
                    assignments=','.join(f'{field}=?' for field in text_updates)
                    db.execute(f"UPDATE dramas SET {assignments},updated_at=strftime('%Y-%m-%d %H:%M:%f','now') WHERE id=?",(*text_updates.values(),did))
                    if 'poster_url' in data: remove_saved_poster(previous_poster)
                if 'episode_count' in data:
                    db.execute("UPDATE dramas SET episode_count=?,updated_at=strftime('%Y-%m-%d %H:%M:%f','now') WHERE id=?",(episode_count_value,did))
                if release_year_value is not None:
                    db.execute("UPDATE dramas SET release_year=?,updated_at=strftime('%Y-%m-%d %H:%M:%f','now') WHERE id=?",(release_year_value,did))
                if watch_dates:
                    assignments=','.join(f'{field}=?' for field in watch_dates)
                    db.execute(f"UPDATE dramas SET {assignments},updated_at=strftime('%Y-%m-%d %H:%M:%f','now') WHERE id=?",(*watch_dates.values(),did))
                if dropped_value is not None:
                    db.execute("UPDATE dramas SET dropped=?,dropped_at=CASE WHEN ?=1 THEN strftime('%Y-%m-%d %H:%M:%f','now') ELSE NULL END,journal_id=CASE WHEN ?=1 THEN NULL ELSE journal_id END,updated_at=strftime('%Y-%m-%d %H:%M:%f','now') WHERE id=?",(dropped_value,dropped_value,dropped_value,did))
                if flag_values:
                    assignments=','.join(f'{field}=?' for field in flag_values)
                    db.execute(f"UPDATE dramas SET {assignments},updated_at=strftime('%Y-%m-%d %H:%M:%f','now') WHERE id=?",(*flag_values.values(),did))
                if 'show_score' in data:
                    db.execute("UPDATE dramas SET show_score=?,dropped=0,dropped_at=NULL,completed_at=CASE WHEN ? IS NULL THEN NULL ELSE coalesce(completed_at,strftime('%Y-%m-%d %H:%M:%f','now')) END,watch_end_date=CASE WHEN ? IS NULL THEN NULL ELSE coalesce(watch_end_date,date('now')) END,updated_at=strftime('%Y-%m-%d %H:%M:%f','now') WHERE id=?",(score_value,score_value,score_value,did))
                if category_values:
                    assignments=','.join(f'{column}=?' for column in category_values)
                    db.execute(f"UPDATE dramas SET {assignments},updated_at=strftime('%Y-%m-%d %H:%M:%f','now') WHERE id=?",(*category_values.values(),did))
                return self.send_json(rowdict(db.execute('SELECT * FROM dramas WHERE id=?',(did,)).fetchone()))
        if len(parts) == 4 and parts[:2] == ['api','dramas'] and parts[3] == 'cast':
            try: did = int(parts[2])
            except ValueError: return self.send_json({'error':'Not found'},404)
            data = self.body()
            entries = data.get('cast')
            if not isinstance(entries, list): return self.send_json({'error':'Cast must be a list.'},400)
            if len(entries) > MAX_CAST_MEMBERS: return self.send_json({'error':f'Keep the cast list to {MAX_CAST_MEMBERS} actors or fewer.'},400)
            cleaned = []
            summary_count = 0
            for entry in entries:
                if not isinstance(entry, dict): return self.send_json({'error':'Invalid cast entry.'},400)
                name = str(entry.get('name','') or '').strip()
                raw_actor_id=entry.get('actor_id')
                try: actor_id=int(raw_actor_id) if raw_actor_id not in (None,'') else None
                except (TypeError,ValueError): return self.send_json({'error':'Choose an existing actor or enter a new actor name.'},400)
                if (not actor_id and not name) or len(name)>100: return self.send_json({'error':'Actor names must be 100 characters or fewer.'},400)
                gender = str(entry.get('gender','') or '').strip().lower()
                if gender and gender not in ('male','female'): return self.send_json({'error':'Actor gender must be male, female, or blank.'},400)
                if not gender and name: gender = infer_cast_gender(name)
                role_type = str(entry.get('role_type','main') or 'main').strip().lower()
                if role_type not in ('main','support','guest'): return self.send_json({'error':'Role type must be main, support, or guest.'},400)
                in_summary = parse_bool(entry.get('in_summary'),0)
                in_journal = parse_bool(entry.get('in_journal'),0)
                if in_summary is None or in_journal is None: return self.send_json({'error':'Cast flags must be true or false.'},400)
                summary_count += in_summary
                photo_size=str(entry.get('photo_size') or ('small' if in_journal else ''))
                if photo_size not in ('','big','small'): return self.send_json({'error':'Choose a valid photo size.'},400)
                cleaned.append((actor_id,name,gender,in_summary,in_journal,role_type,photo_size if in_journal else ''))
            if summary_count > 4: return self.send_json({'error':'Choose no more than 4 actors for the summary card.'},400)
            default_stops = {}
            for field in ('card_defaults_stopped','journal_defaults_stopped'):
                if field in data:
                    value = parse_bool(data[field])
                    if value is None: return self.send_json({'error':'Invalid cast default setting.'},400)
                    default_stops[field] = value
            with connect() as db:
                if not db.execute('SELECT id FROM dramas WHERE id=?',(did,)).fetchone():
                    return self.send_json({'error':'Drama not found.'},404)
                for field, value in default_stops.items():
                    if value: db.execute(f'UPDATE dramas SET {field}=1 WHERE id=?',(did,))
                for actor_id,*_ in cleaned:
                    if actor_id and not db.execute('SELECT id FROM actors WHERE id=?',(actor_id,)).fetchone():
                        return self.send_json({'error':'Choose a valid existing actor.'},400)
                existing_character_links=[(row['character_id'],row['actor_id'],row['name'].casefold()) for row in db.execute('SELECT cc.character_id,cm.actor_id,cm.name FROM character_cast cc JOIN cast_members cm ON cm.id=cc.cast_member_id WHERE cm.drama_id=?',(did,))]
                db.execute('DELETE FROM cast_members WHERE drama_id=?',(did,))
                affected=set()
                new_cast_by_actor={}
                for position,(actor_id,name,gender,in_summary,in_journal,role_type,photo_size) in enumerate(cleaned):
                    if actor_id:
                        actor=db.execute('SELECT id,name,gender FROM actors WHERE id=?',(actor_id,)).fetchone()
                    else:
                        last_name,first_name=split_actor_name(name)
                        actor_id=db.execute('INSERT INTO actors(name,last_name,first_name,gender) VALUES(?,?,?,?)',(name,last_name,first_name,gender or infer_cast_gender(name))).lastrowid
                        actor=db.execute('SELECT id,name,gender FROM actors WHERE id=?',(actor_id,)).fetchone()
                    actor_gender=gender or actor['gender'] or infer_cast_gender(actor['name'])
                    if actor_gender and actor['gender']!=actor_gender:
                        db.execute('UPDATE actors SET gender=? WHERE id=?',(actor_gender,actor['id']))
                        db.execute('UPDATE cast_members SET gender=? WHERE actor_id=?',(actor_gender,actor['id']))
                        affected.update(row['drama_id'] for row in db.execute('SELECT DISTINCT drama_id FROM cast_members WHERE actor_id=?',(actor['id'],)))
                    new_cast_id=db.execute('INSERT INTO cast_members(drama_id,name,gender,in_summary,in_journal,sort_order,actor_id,role_type,photo_size) VALUES(?,?,?,?,?,?,?,?,?)',(did,actor['name'],actor_gender,in_summary,in_journal,position,actor['id'],role_type,photo_size)).lastrowid
                    new_cast_by_actor[actor['id']]=new_cast_id
                    new_cast_by_actor[actor['name'].casefold()]=new_cast_id
                for character_id,actor_id,actor_name in existing_character_links:
                    new_cast_id=new_cast_by_actor.get(actor_id) or new_cast_by_actor.get(actor_name)
                    if new_cast_id: db.execute('INSERT OR IGNORE INTO character_cast(character_id,cast_member_id) VALUES(?,?)',(character_id,new_cast_id))
                sync_legacy_cast(db, did)
                for other_id in affected-{did}: sync_legacy_cast(db,other_id)
                db.execute("UPDATE dramas SET updated_at=strftime('%Y-%m-%d %H:%M:%f','now') WHERE id=?",(did,))
                return self.send_json(cast_for(db, did))
        if len(parts) != 5 or parts[:2] != ['api','dramas'] or parts[3] not in ('characters','moments'):
            return self.send_json({'error':'Not found'},404)
        try: did, item_id = int(parts[2]), int(parts[4])
        except ValueError: return self.send_json({'error':'Not found'},404)
        data = self.body()
        with connect() as db:
            if parts[3] == 'characters':
                name = str(data.get('name','')).strip()
                if not name: return self.send_json({'error':'Please enter a character name.'},400)
                short_form=str(data.get('short_form','')).strip()
                notes=str(data.get('notes','')).strip()
                if len(short_form)>4: return self.send_json({'error':'Short form must be 4 characters or fewer.'},400)
                if 'cast_member_ids' in data:
                    try: cast_ids=checked_character_cast_ids(db,did,data.get('cast_member_ids'))
                    except ValueError as error: return self.send_json({'error':str(error)},400)
                result = db.execute('UPDATE characters SET short_form=?,name=?,notes=? WHERE id=? AND drama_id=?',(short_form,name,notes,item_id,did))
                if not result.rowcount: return self.send_json({'error':'Character not found.'},404)
                if 'cast_member_ids' in data:
                    db.execute('DELETE FROM character_cast WHERE character_id=?',(item_id,))
                    db.executemany('INSERT INTO character_cast(character_id,cast_member_id) VALUES(?,?)',[(item_id,cast_id) for cast_id in cast_ids])
            else:
                moment = db.execute('SELECT * FROM moments WHERE id=? AND drama_id=?',(item_id,did)).fetchone()
                if not moment: return self.send_json({'error':'Moment not found.'},404)
                text = str(data.get('text',moment['text'])).strip()
                emoji = str(data.get('emoji',moment['emoji']))
                try: rating = int(data.get('rating',moment['rating']))
                except (TypeError,ValueError): return self.send_json({'error':'Hit value must be from 0 to 4.'},400)
                allowed = ('📖','💋','🦋','💍','🖐️','⚔️','💀','💧','💭','📄','boxed-t')
                if not text: return self.send_json({'error':'Please add a note.'},400)
                if emoji not in allowed or rating not in range(0,5): return self.send_json({'error':'Invalid moment selection.'},400)
                if emoji == '📄':
                    episode = None
                else:
                    current = db.execute('SELECT episode FROM dramas WHERE id=?',(did,)).fetchone()['episode']
                    try: episode = max(0,int(data.get('episode',moment['episode'] if moment['episode'] is not None else current)))
                    except (TypeError,ValueError): return self.send_json({'error':'Episode must be a number.'},400)
                rewatch_added_value = None
                if 'rewatch_added' in data:
                    rewatch_added_value = parse_bool(data.get('rewatch_added'), None)
                    if rewatch_added_value is None: return self.send_json({'error':'Rewatch marker must be true or false.'},400)
                assignments = ['text=?','emoji=?','rating=?','episode=?']
                values = [text,emoji,rating,episode]
                if rewatch_added_value is not None:
                    assignments.append('rewatch_added=?'); values.append(rewatch_added_value)
                values.extend([item_id,did])
                db.execute(f"UPDATE moments SET {','.join(assignments)} WHERE id=? AND drama_id=?", values)
            db.execute("UPDATE dramas SET updated_at=strftime('%Y-%m-%d %H:%M:%f','now') WHERE id=?",(did,))
        return self.send_json({'ok':True})

    def log_message(self, fmt, *args):
        print('%s - %s' % (self.address_string(), fmt % args))


if __name__ == '__main__':
    init_db()
    route = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        route.connect(('8.8.8.8', 80))
        lan_ip = route.getsockname()[0]
    except OSError:
        lan_ip = 'your-computer-ip'
    finally:
        route.close()
    print(f'C-drama tracker running at http://127.0.0.1:{PORT}')
    print(f'On your home network, open http://{lan_ip}:{PORT}.')
    ThreadingHTTPServer(('0.0.0.0', PORT), Handler).serve_forever()
