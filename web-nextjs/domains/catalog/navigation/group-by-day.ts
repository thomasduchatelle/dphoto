import {Media, MediaWithinADay} from "../language";

export type MediasOrder = "oldest-first" | "newest-first"

export function groupByDay(medias: Media[], order: MediasOrder): MediaWithinADay[] {
    const direction = order === "oldest-first" ? 1 : -1

    return [...medias]
        .sort((a, b) => direction * (a.time.getTime() - b.time.getTime()))
        .reduce((days: MediaWithinADay[], media) => {
            const day = new Date(media.time)
            day.setHours(0, 0, 0, 0)

            const lastDay = days[days.length - 1]
            if (lastDay?.day.getTime() === day.getTime()) {
                lastDay.medias.push(media)
            } else {
                days.push({day, medias: [media]})
            }
            return days
        }, [])
}
