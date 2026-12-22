import { useEffect, useState, useRef } from "react";
import { Launch, LaunchEvent } from "./launch";

function NumToTOffset(num: number, leadChar: string = "T"): string {
  const sign = num >= 0 ? "+" : "-";
  num = Math.abs(num);
  const seconds = Math.floor(num / 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${leadChar}${sign}${pad(Math.floor(seconds / 3600))}:${pad(Math.floor((seconds % 3600) / 60))}:${pad(seconds % 60)}`;
}

function Timer(time: Date, leadChar: string = "T"): string {
  const now = new Date().getTime();
  const launch = time.getTime();
  const diff = Math.abs(now - launch);
  return NumToTOffset(launch < now ? diff : -diff, leadChar);
}

function App() {
  const [launch, setLaunch] = useState<Launch | null>(null);
  const [altLaunch, setAltLaunch] = useState<Launch | null>(null);
  const [selected, setSelected] = useState<LaunchEvent[][number] | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [, setTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (selected) dialogRef.current?.showModal();
  }, [selected]);

  return (
    <>
      <div className="container">
        <div className="row">
          <h1 style={{ fontSize: "8rem" }} className="text-center">
            {launch == null ? "--:--:--" : Timer(launch.getTime())}
          </h1>
        </div>
        <div className="row justify-content-center">
          <div className="input-group w-auto">
            <button
              type="button"
              className="btn-solid"
              disabled={launch == null}
              onClick={() => launch!.toggleHold()}
            >
              Hold
            </button>
            <button
              type="button"
              className="btn-solid"
              disabled={altLaunch == null}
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
                launch.timeline.map((e, i) => (
                  <tr
                    className={
                      i === launch.nextEventIndex()
                        ? "theme-inverse"
                        : undefined
                    }
                    onClick={() => setSelected(e)}
                  >
                    <td>{NumToTOffset(e.time)}</td>
                    <td>{e.name}</td>
                    <td>
                      {Timer(new Date(launch.getTime().getTime() + e.time), "")}
                    </td>
                    <td>
                      {new Date(
                        launch.getTime().getTime() + e.time,
                      ).toLocaleString(undefined)}
                    </td>
                  </tr>
                ))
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
              <p>{`${NumToTOffset(selected.time)} / ${Timer(
                new Date(launch.getTime().getTime() + selected.time),
                "",
              )}`}</p>
              <p>{`Local: ${new Date(
                launch.getTime().getTime() + selected.time,
              ).toLocaleString()}`}</p>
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
