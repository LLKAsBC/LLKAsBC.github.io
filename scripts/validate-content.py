#!/usr/bin/env python3
from __future__ import annotations

import json
import re
import sys
from datetime import date, datetime, time, timedelta, timezone
from pathlib import Path


ROOT = Path(__file__).resolve().parent.parent
DATE_RE = re.compile(r"^\d{4}-\d{1,2}-\d{1,2}$")
TIME_RE = re.compile(r"^([01]?\d|2[0-3]):[0-5]\d$")
IMAGE_SUFFIXES = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".avif", ".svg"}
BANNER_TAGS = {"limited", "permanent"}
BANNER_PHASES = {"upper", "lower", "full"}
WEAPON_TYPES = {"weapon", "lightcone", "wengine"}
CHARACTER_ID_RE = re.compile(r"^(upper|lower|full)\d{3}$")


def fail(message: str) -> None:
    print(f"ERROR: {message}", file=sys.stderr)
    raise SystemExit(1)


def load_json(path: Path) -> dict:
    if not path.is_file():
        fail(f"missing file: {path.relative_to(ROOT)}")
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        fail(f"invalid JSON in {path.relative_to(ROOT)}: {exc}")


def check_date(value: object, field: str, path: Path) -> None:
    if value in (None, ""):
        return
    if not isinstance(value, str) or not DATE_RE.match(value):
        fail(f"{path.relative_to(ROOT)}: {field} must use YYYY-MM-DD")
    try:
        date.fromisoformat(normalize_date(value))
    except ValueError:
        fail(f"{path.relative_to(ROOT)}: {field} is not a valid calendar date")


def normalize_date(value: str) -> str:
    year, month, day = value.split("-")
    return f"{year}-{int(month):02d}-{int(day):02d}"


def parse_datetime(value: object, field: str, path: Path) -> datetime | None:
    if value in (None, ""):
        return None
    if not isinstance(value, str):
        fail(f"{path.relative_to(ROOT)}: {field} must be a string")
    try:
        if DATE_RE.match(value):
            return datetime.combine(
                date.fromisoformat(normalize_date(value)),
                time.min,
                timezone(timedelta(hours=8)),
            )
        parsed = datetime.fromisoformat(value)
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=timezone(timedelta(hours=8)))
        return parsed
    except ValueError:
        fail(f"{path.relative_to(ROOT)}: {field} must use YYYY-MM-DD or an ISO datetime")


def normalize_time(value: str) -> str:
    hours, minutes = value.split(":", 1)
    return f"{int(hours):02d}:{minutes}"


def is_external(path: str) -> bool:
    return path.startswith(("http://", "https://", "//", "data:", "mailto:"))


def check_image_reference(game_dir: Path, value: object, field: str, path: Path) -> None:
    if value in (None, ""):
        return
    if not isinstance(value, str):
        fail(f"{path.relative_to(ROOT)}: {field} must be a string")
    if is_external(value):
        return
    if value.startswith("/"):
        fail(f"{path.relative_to(ROOT)}: {field} must be relative to the game folder")

    image_path = (game_dir / value).resolve()
    try:
        image_path.relative_to(game_dir.resolve())
    except ValueError:
        fail(f"{path.relative_to(ROOT)}: {field} escapes the game folder")

    if image_path.suffix.lower() not in IMAGE_SUFFIXES:
        fail(f"{path.relative_to(ROOT)}: {field} must include an image extension")

    marker_path = image_path.with_name(f"{image_path.stem}_{image_path.suffix.lstrip('.')}")
    if not image_path.is_file() and not marker_path.is_file():
        fail(
            f"{path.relative_to(ROOT)}: {field} needs {value} "
            f"or placeholder {marker_path.relative_to(ROOT)}"
        )


def validate_games() -> tuple[int, int]:
    manifest_path = ROOT / "content/games/manifest.json"
    manifest = load_json(manifest_path)
    game_paths = manifest.get("games")
    if not isinstance(game_paths, list) or not game_paths:
        fail("content/games/manifest.json: games must be a non-empty array")

    total_items = 0
    for relative in game_paths:
        if not isinstance(relative, str):
            fail("content/games/manifest.json: every game path must be a string")
        path = ROOT / "content/games" / relative
        game = load_json(path)
        for field in ("id", "name", "version"):
            if not game.get(field):
                fail(f"{path.relative_to(ROOT)}: missing required field {field}")

        game_dir = path.parent
        card_fit = game.get("cardImageFit", "cover")
        if card_fit not in ("cover", "contain"):
            fail(f"{path.relative_to(ROOT)}: cardImageFit must be cover or contain")
        check_image_reference(game_dir, game.get("cardImage"), "cardImage", path)

        auto = game.get("AUTO", False)
        if not isinstance(auto, bool):
            fail(f"{path.relative_to(ROOT)}: AUTO must be true or false")
        if "autoBrackets" in game and not isinstance(game["autoBrackets"], bool):
            fail(f"{path.relative_to(ROOT)}: autoBrackets must be true or false")
        schedule_mode = game.get("scheduleMode", "standard")
        if schedule_mode not in ("standard", "endfield"):
            fail(f"{path.relative_to(ROOT)}: scheduleMode must be standard or endfield")
        version_start = game.get("versionStart")
        version_days = game.get("versionDays", 42)
        if auto:
            if not version_start:
                fail(f"{path.relative_to(ROOT)}: AUTO mode requires versionStart")
            check_date(version_start, "versionStart", path)
            if not isinstance(version_days, int) or version_days < 1:
                fail(f"{path.relative_to(ROOT)}: versionDays must be a positive integer")
            auto_rule = game.get("autoRule")
            if not isinstance(auto_rule, dict):
                fail(f"{path.relative_to(ROOT)}: AUTO mode requires autoRule")
            duration_days = auto_rule.get("durationDays", 21)
            if not isinstance(duration_days, int) or duration_days < 1:
                fail(f"{path.relative_to(ROOT)}: autoRule.durationDays must be a positive integer")
            start_day = date.fromisoformat(normalize_date(version_start))
            transition_day = start_day + timedelta(days=duration_days)
            version_end_day = start_day + timedelta(days=version_days - 1)
            for phase in sorted(BANNER_PHASES):
                rule = auto_rule.get(phase)
                if not isinstance(rule, dict):
                    fail(f"{path.relative_to(ROOT)}: autoRule.{phase} is required")
                for time_field in ("startTime", "endTime"):
                    value = rule.get(time_field)
                    if not isinstance(value, str) or not TIME_RE.match(value):
                        fail(
                            f"{path.relative_to(ROOT)}: autoRule.{phase}.{time_field} "
                            "must use HH:MM"
                        )
                start_clock = time.fromisoformat(normalize_time(rule["startTime"]))
                end_clock = time.fromisoformat(normalize_time(rule["endTime"]))
                if phase == "lower":
                    phase_start = datetime.combine(transition_day, start_clock)
                    phase_end = datetime.combine(version_end_day, end_clock)
                elif phase == "upper":
                    phase_start = datetime.combine(start_day, start_clock)
                    phase_end = datetime.combine(transition_day, end_clock)
                else:
                    phase_start = datetime.combine(start_day, start_clock)
                    phase_end = datetime.combine(version_end_day, end_clock)
                if phase_start >= phase_end:
                    fail(f"{path.relative_to(ROOT)}: autoRule.{phase} ends before it starts")
        else:
            parse_datetime(version_start, "versionStart", path)
            parse_datetime(game.get("versionEnd"), "versionEnd", path)

        if "banners" in game:
            items = game.get("banners", [])
            item_field = "banners"
        else:
            items = game.get("events", [])
            item_field = "events"

        if not isinstance(items, list):
            fail(f"{path.relative_to(ROOT)}: {item_field} must be an array")
        total_items += len(items)
        item_ids = {
            item.get("id")
            for item in items
            if isinstance(item, dict) and item.get("id")
        }
        for index, item in enumerate(items):
            if not isinstance(item, dict) or not item.get("name"):
                fail(f"{path.relative_to(ROOT)}: {item_field}[{index}].name is required")
            tag = item.get("tag")
            start = item.get("start")
            end = item.get("end")
            if not auto:
                start_dt = parse_datetime(start, f"{item_field}[{index}].start", path)
                end_dt = parse_datetime(end, f"{item_field}[{index}].end", path)
                if start_dt and end_dt and start_dt > end_dt:
                    fail(f"{path.relative_to(ROOT)}: {item_field}[{index}] ends before it starts")
            if item_field == "banners":
                if tag not in BANNER_TAGS:
                    fail(f"{path.relative_to(ROOT)}: {item_field}[{index}].tag must be limited or permanent")
                if item.get("visible") not in (0, 1):
                    fail(f"{path.relative_to(ROOT)}: {item_field}[{index}].visible must be 0 or 1")
                pool_type = item.get("poolType")
                if pool_type in WEAPON_TYPES:
                    if "start" in item or "end" in item:
                        fail(
                            f"{path.relative_to(ROOT)}: {item_field}[{index}] "
                            "weapon banners must not set start/end"
                        )
                    if tag == "limited" and not item.get("follow"):
                        fail(
                            f"{path.relative_to(ROOT)}: {item_field}[{index}] "
                            "limited weapon banners require follow"
                        )
                    if item.get("follow") and item["follow"] not in item_ids:
                        fail(
                            f"{path.relative_to(ROOT)}: {item_field}[{index}].follow "
                            f"references unknown banner id {item['follow']}"
                        )
                if tag == "limited" and pool_type == "character":
                    character_id = item.get("id")
                    if not isinstance(character_id, str) or not CHARACTER_ID_RE.match(character_id):
                        fail(
                            f"{path.relative_to(ROOT)}: {item_field}[{index}].id "
                            "must use upper001, lower001, or full001 format"
                        )
                if tag == "limited":
                    phase = item.get("phase")
                    if phase not in BANNER_PHASES:
                        fail(f"{path.relative_to(ROOT)}: {item_field}[{index}].phase must be upper, lower, or full")
                    if not auto and pool_type not in WEAPON_TYPES and (not start or not end):
                        fail(
                            f"{path.relative_to(ROOT)}: {item_field}[{index}] "
                            "needs start and end when AUTO is false"
                        )
                elif item.get("phase"):
                    fail(f"{path.relative_to(ROOT)}: permanent banner must not set phase")
                if "showText" in item and not isinstance(item["showText"], bool):
                    fail(f"{path.relative_to(ROOT)}: {item_field}[{index}].showText must be true or false")
                if "description" in item and not isinstance(item["description"], str):
                    fail(f"{path.relative_to(ROOT)}: {item_field}[{index}].description must be a string")
                if item.get("poolType") not in (None, "character", "lightcone", "weapon", "wengine"):
                    fail(
                        f"{path.relative_to(ROOT)}: {item_field}[{index}].poolType "
                        "must be character, lightcone, weapon, or wengine"
                    )
                if "durationVisits" in item:
                    visits = item["durationVisits"]
                    if not isinstance(visits, int) or visits < 1:
                        fail(
                            f"{path.relative_to(ROOT)}: {item_field}[{index}].durationVisits "
                            "must be a positive integer"
                        )
                if schedule_mode == "endfield" and item.get("poolType") == "weapon" and "durationVisits" not in item:
                    fail(
                        f"{path.relative_to(ROOT)}: {item_field}[{index}] "
                        "needs durationVisits for Endfield weapon banners"
                    )
            check_image_reference(
                game_dir,
                item.get("image"),
                f"{item_field}[{index}].image",
                path,
            )
            images = item.get("images")
            if images is not None:
                if not isinstance(images, list):
                    fail(f"{path.relative_to(ROOT)}: {item_field}[{index}].images must be an array")
                for image_index, image in enumerate(images):
                    check_image_reference(
                        game_dir,
                        image,
                        f"{item_field}[{index}].images[{image_index}]",
                        path,
                    )

    return len(game_paths), total_items


def validate_posts() -> int:
    path = ROOT / "content/blog/posts.json"
    data = load_json(path)
    posts = data.get("posts")
    if not isinstance(posts, list):
        fail("content/blog/posts.json: posts must be an array")

    for index, post in enumerate(posts):
        if not isinstance(post, dict):
            fail(f"content/blog/posts.json: posts[{index}] must be an object")
        for field in ("title", "date", "url"):
            if not post.get(field):
                fail(f"content/blog/posts.json: posts[{index}].{field} is required")
        check_date(post["date"], f"posts[{index}].date", path)
        post_path = ROOT / post["url"]
        if not post_path.is_file():
            fail(f"content/blog/posts.json: post file not found: {post['url']}")

    return len(posts)


def validate_projects() -> int:
    path = ROOT / "content/projects/projects.json"
    data = load_json(path)
    projects = data.get("projects")
    if not isinstance(projects, list):
        fail("content/projects/projects.json: projects must be an array")
    for index, project in enumerate(projects):
        if not isinstance(project, dict) or not project.get("name"):
            fail(f"content/projects/projects.json: projects[{index}].name is required")
    return len(projects)


def main() -> None:
    games, banners = validate_games()
    posts = validate_posts()
    projects = validate_projects()
    print(f"Content OK: {games} games, {banners} banners, {posts} posts, {projects} projects.")


if __name__ == "__main__":
    main()
