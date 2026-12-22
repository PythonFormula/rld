import { parse } from "yaml";

interface LaunchFileEvent {
  time: string;
  name: string;
  is_relative: boolean;
}

interface LaunchFile {
  mission_name: string;
  launch_time: string;
  tz_short: string;
  tz_long: string;
  timeline: LaunchFileEvent[];
}

export class LaunchEvent {
  name!: string;
  relTime?: number;
  staticTime?: Date;
  constructor(name: string, relTime?: number, staticTime?: Date) {
    this.name = name;
    this.relTime = relTime;
    this.staticTime = staticTime;
  }
  getTime(launch: Launch, ignoreDelayOffset: boolean = false): Date {
    if (this.staticTime != null) {
      return this.staticTime;
    } else if (this.relTime != null) {
      return new Date(
        launch.getTime(ignoreDelayOffset).getTime() + this.relTime,
      );
    } else {
      throw Error("Event has neither time");
    }
  }
  getRelTime(launch: Launch): number {
    return this.getTime(launch).getTime() - launch.getTime().getTime();
  }
  hasPassed(launch: Launch): boolean {
    return this.getTime(launch).getTime() < Date.now();
  }
}

function parseTOffset(text: string): number {
  let time: number = 0;
  let chars: string = "";
  const units: Record<string, number> = {
    s: 1,
    m: 60,
    h: 60 * 60,
    d: 24 * 60 * 60,
  };
  for (const c of text.slice(2)) {
    if (c in units) {
      time += Number(chars) * units[c];
      chars = "";
    } else {
      chars += c;
    }
  }
  if (text.at(1) === "-") {
    time = -time;
  }
  return time;
}

export class Launch {
  name!: string;
  time!: Date;
  originalTime!: Date;
  timeline!: LaunchEvent[];
  holdStarted?: Date;
  delayOffset!: number;
  tzShort: string;
  tzLong: string;

  constructor(fileContent: string) {
    const parsed: LaunchFile = parse(fileContent);
    this.name = parsed.mission_name;
    this.time = new Date(parsed.launch_time);
    this.originalTime = new Date(parsed.launch_time);
    this.tzShort = parsed.tz_short;
    this.tzLong = parsed.tz_long;
    this.timeline = parsed.timeline.map(
      (e) =>
        new LaunchEvent(
          e.name,
          e.is_relative ? parseTOffset(e.time) * 1000 : undefined,
          e.is_relative ? undefined : new Date(e.time),
        ),
    );
    this.delayOffset = 0;
  }

  recycle(t: number = 60) {
    this.time = new Date(
      new Date().getTime() + 1000 * t - 1000 * this.delayOffset,
    );
    if (this.holdStarted != null) {
      this.holdStarted = new Date();
    }
  }

  getTime(ignoreDelayOffset: boolean = false) {
    if (this.holdStarted == null) {
      return new Date(
        this.time.getTime() + (ignoreDelayOffset ? 0 : this.delayOffset * 1000),
      );
    }
    return new Date(
      this.time.getTime() +
        Date.now() -
        this.holdStarted.getTime() +
        this.delayOffset * 1000,
    );
  }

  toggleHold() {
    if (this.holdStarted == null) {
      this.holdStarted = new Date();
    } else {
      this.time = new Date(this.getTime().getTime() - 1000 * this.delayOffset);
      this.holdStarted = undefined;
    }
  }

  nextEventIndex(events: LaunchEvent[] = this.timeline) {
    let i = 0;
    for (const e of events.toSorted(
      (a, b) => a.getTime(this).getTime() - b.getTime(this).getTime(),
    )) {
      if (e.getTime(this).getTime() > Date.now()) {
        return i;
      }
      i++;
    }
  }

  nearbyEvents(): LaunchEvent[] {
    const start = Math.max(0, (this.nextEventIndex() ?? 0) - 1);
    const end = Math.min(
      this.timeline.length,
      (this.nextEventIndex() ?? this.timeline.length) + 3,
    );
    return this.timeline.slice(start, end);
  }

  hasPassed() {
    return this.getTime().getTime() < Date.now();
  }
}
