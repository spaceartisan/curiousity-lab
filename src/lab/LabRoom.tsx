import { takeOpen } from "../activity/open-request";
import { useState, type ReactNode } from "react";
import { BenchUnknowns } from "./BenchUnknowns";
import { Differential } from "./Differential";
import { readLab, writeLab, type LabProgress } from "./lab-progress";

import { keep, remember } from "../puzzles/util";
import { Tabs, useActivityNotice, type RoomProps } from "../puzzles/Rooms";

type Room = "bench" | "heme" | "microscope";
const ROOMS: [Room, string][] = [
  ["bench", "Microbiology bench"],
  ["heme", "Hematology"],
  ["microscope", "Microscope & notebook"],
];

export function LabRoom({
  microscope,
  sound,
  atMicroscope = false,
  ...props
}: RoomProps & {
  microscope: ReactNode;
  sound: boolean;
  /** Open on the microscope when a slide is already in progress. */
  atMicroscope?: boolean;
}) {
  const [gifted] = useState(() => takeOpen("bench"));
  const [room, setRoom] = useState<Room>(() =>
    gifted
      ? "bench"
      : remember("lab-room-tab", {
          tab: (atMicroscope ? "microscope" : "bench") as Room,
        }).tab,
  );
  const go = (next: Room) => {
    setRoom(next);
    keep("lab-room-tab", { tab: next });
  };
  useActivityNotice(
    props,
    "lab",
    ROOMS.find(([id]) => id === room)![1],
    room === "microscope",
  );
  const [progress, setProgress] = useState<LabProgress>(readLab);
  const update = (p: LabProgress) => {
    setProgress(p);
    writeLab(p);
  };
  return (
    <div className="music-room lab-room">
      <Tabs label="Laboratory" tabs={ROOMS} value={room} onChange={go} />
      {room === "bench" && (
        <BenchUnknowns
          progress={progress}
          onProgress={update}
          initialCase={gifted}
        />
      )}
      {room === "heme" && (
        <Differential progress={progress} onProgress={update} sound={sound} />
      )}
      {room === "microscope" && (
        <>
          {microscope}
          {props.sessionBar}
        </>
      )}
    </div>
  );
}
