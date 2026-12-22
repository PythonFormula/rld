import { useEffect, useState, useRef } from "react";
import { Launch, LaunchEvent } from "./launch";

function NumToTOffset(
  num: number,
  leadChar: string = "T",
  includeSign: boolean = true,
  letterSeparators: boolean = false,
): string {
  let sign = "";
  if (includeSign) {
    sign = num >= 0 ? "+" : "-";
  }
  num = Math.abs(num);
  const seconds = Math.floor(num / 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${leadChar}${sign}${pad(Math.floor(seconds / 3600))}${letterSeparators ? "h " : ":"}${pad(Math.floor((seconds % 3600) / 60))}${letterSeparators ? "m " : ":"}${pad(seconds % 60)}${letterSeparators ? "s" : ""}`;
}

function Timer(
  time: Date,
  leadChar: string = "T",
  includeSign: boolean = true,
  letterSeparators: boolean = false,
): string {
  const now = new Date().getTime();
  const launch = time.getTime();
  const diff = Math.abs(now - launch);
  return NumToTOffset(
    launch < now ? diff : -diff,
    leadChar,
    includeSign,
    letterSeparators,
  );
}

function TimerToEvent(
  event: LaunchEvent,
  launch: Launch,
  leadChar: string = "",
  includeSign: boolean = true,
  letterSeparators: boolean = false,
): string {
  return Timer(event.getTime(launch), leadChar, includeSign, letterSeparators);
}

function EventLocalTime(event: LaunchEvent, launch: Launch): string {
  return event.getTime(launch).toLocaleString(undefined);
}

function TimeAtTz(time: Date, timezone: string): string {
  return time.toLocaleString("en-US", {
    timeZone: timezone,
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
  });
}

function EventTimeAt(
  event: LaunchEvent,
  launch: Launch,
  timezone: string,
): string {
  return TimeAtTz(event.getTime(launch, true), timezone);
}

function App() {
  const [launch, setLaunch] = useState<Launch | null>(null);
  const [altLaunch, setAltLaunch] = useState<Launch | null>(null);
  const [selected, setSelected] = useState<LaunchEvent[][number] | null>(null);
  const [copied, setCopied] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const copyRef = useRef<HTMLElement>(null);
  const [, setTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (selected) dialogRef.current?.showModal();
  }, [selected]);

  const copy = async () => {
    await navigator.clipboard.writeText(copyRef.current?.textContent ?? "");
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  function EventRow(event: LaunchEvent, launch: Launch, highlight: boolean) {
    return (
      <tr
        className={highlight ? "theme-inverse" : undefined}
        onClick={() => setSelected(event)}
      >
        <td>{NumToTOffset(event.getRelTime(launch))}</td>
        <td>{event.name}</td>
        <td>{TimerToEvent(event, launch)}</td>
        <td>{EventLocalTime(event, launch)}</td>
      </tr>
    );
  }

  return (
    <>
      <div className="container">
        <div className="row">
          <h1
            style={{ fontSize: "8rem", lineHeight: 1 }}
            className="d-flex justify-content-center align-items-center gap-3"
          >
            {launch?.holdStarted && (
              <i
                className="bi bi-pause-circle-fill"
                style={{
                  fontSize: "0.5em",
                  lineHeight: 1,
                  position: "relative",
                  top: "0.2em",
                }}
              ></i>
            )}
            {launch == null ? "--:--:--" : Timer(launch.getTime())}
          </h1>
        </div>
        <div className="d-flex justify-content-center gap-3">
          {launch?.holdStarted ? (
            <p className="text-center">{`Holding for: ${NumToTOffset(Date.now() - launch.holdStarted.getTime(), "", false, true)}`}</p>
          ) : (
            <></>
          )}
          <p>{`Launch site time: ${launch ? TimeAtTz(new Date(), launch.tzLong) : "Unknown"}`}</p>
        </div>
        <div className="row justify-content-center">
          <div className="input-group w-auto">
            <button
              type="button"
              className="btn-solid"
              disabled={launch == null || launch.hasPassed()}
              onClick={() => launch!.toggleHold()}
            >
              Hold
            </button>
            <button
              type="button"
              className="btn-solid"
              disabled={altLaunch == null || launch?.hasPassed()}
              onClick={() => {
                const p = document.getElementById(
                  "launch-file-input",
                ) as HTMLInputElement;
                const a = document.getElementById(
                  "alt-launch-file-input",
                ) as HTMLInputElement;
                p.files = a.files;
                a.value = "";
                setLaunch(altLaunch);
                setAltLaunch(null);
              }}
            >
              Scrub
            </button>
            <button
              type="button"
              className="btn-solid"
              disabled={launch == null}
              onClick={() => launch!.recycle()}
            >
              Recycle (T-60)
            </button>
            <button
              type="button"
              className="btn-solid"
              disabled={launch == null}
              onClick={() =>
                (launch!.time = new Date(launch!.time.getTime() + 1000))
              }
            >
              +1s
            </button>
            <button
              type="button"
              className="btn-solid"
              disabled={launch == null}
              onClick={() =>
                (launch!.time = new Date(launch!.time.getTime() - 1000))
              }
            >
              -1s
            </button>
            <label htmlFor="delay" className="input-group-text">
              Stream delay
            </label>
            <input
              type="number"
              className="form-control"
              id="delay"
              style={{ maxWidth: "10rem" }}
              autoComplete="off"
              onChange={(e) => {
                if (launch) launch.delayOffset = Number(e.target.value);
              }}
            />
          </div>
        </div>
        <div className="row justify-content-center">
          <div className="col">Primary launch file</div>
          <div className="col">Alternative launch file</div>
        </div>
        <div className="row justify-content-center">
          <div className="input-group">
            <input
              type="file"
              id="launch-file-input"
              className="form-control"
              accept=".yaml,.yml,application/x-yaml,text/yaml"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setLaunch(new Launch(await file.text()));
              }}
            />
            <input
              type="file"
              id="alt-launch-file-input"
              className="form-control"
              accept=".yaml,.yml,application/x-yaml,text/yaml"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setAltLaunch(new Launch(await file.text()));
              }}
            />
          </div>
        </div>
        <div className="row">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">T+/-</th>
                <th scope="col">Event</th>
                <th scope="col">Countdown</th>
                <th scope="col">Local time</th>
              </tr>
            </thead>
            <tbody>
              {launch == null ? (
                <></>
              ) : (
                <>
                  {launch
                    .nearbyEvents()
                    .toSorted(
                      (a, b) =>
                        a.getTime(launch).getTime() -
                        b.getTime(launch).getTime(),
                    )
                    .map((e, i) =>
                      EventRow(
                        e,
                        launch,
                        i === launch.nextEventIndex(launch.nearbyEvents()),
                      ),
                    )}
                  <tr style={{ height: "50px" }}>
                    <td></td>
                    <td></td>
                    <td></td>
                    <td></td>
                  </tr>
                  {launch.timeline
                    .toSorted(
                      (a, b) =>
                        a.getTime(launch).getTime() -
                        b.getTime(launch).getTime(),
                    )
                    .map((e, i) =>
                      EventRow(e, launch, i === launch.nextEventIndex()),
                    )}
                </>
              )}
            </tbody>
          </table>
        </div>
      </div>
      <dialog
        ref={dialogRef}
        className="dialog"
        aria-labelledby="eventInfoLabel"
        onClose={() => setSelected(null)}
      >
        <div className="dialog-header">
          <h1 className="dialog-title" id="eventInfoLabel">
            {selected?.name}
          </h1>
          <button
            type="button"
            className="btn-close"
            aria-label="Close"
            onClick={() => dialogRef.current?.close()}
          ></button>
        </div>
        <div className="dialog-body">
          {launch == null || selected == null ? (
            <></>
          ) : (
            <>
              <code
                ref={copyRef}
              >{`${selected.name} @${NumToTOffset(selected.getRelTime(launch))} (${selected.hasPassed(launch) ? "" : "in "}${TimerToEvent(selected, launch, "", false, true)}${selected.hasPassed(launch) ? " ago" : ""}) (${EventTimeAt(selected, launch, launch.tzLong)} ${launch.tzShort})`}</code>
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                aria-label="Copy to clipboard"
                onClick={copy}
              >
                <i
                  className={`bi ${copied ? "bi-clipboard-check" : "bi-clipboard"}`}
                ></i>
              </button>
            </>
          )}
        </div>
        <div className="dialog-footer">
          <button
            type="button"
            className="btn-solid theme-secondary"
            onClick={() => dialogRef.current?.close()}
          >
            Close
          </button>
        </div>
      </dialog>
    </>
  );
}

export default App;
