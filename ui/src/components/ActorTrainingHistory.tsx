import type { actorTrainingCourses } from '../engine/actorTraining.ts'
import { moneyExact } from '../format.ts'

export function ActorTrainingHistory({ courses }: { courses: ReturnType<typeof actorTrainingCourses> }) {
  const history = courses.filter(course => course.status !== 'active').reverse()
  if (!history.length) return null

  return <section className="stack" aria-label="Completed and cancelled acting courses">
    <h3>Training history</h3>
    {history.map(course => <div className="inset stack" key={course.courseId}>
      <strong>{course.skillLabel} · {course.facilityName}</strong>
      {course.status === 'completed'
        ? <span>Completed week {course.endWeek} · scouted skill {course.scoutedBefore} → {course.scoutedAfter} · acting overall {course.ovrBefore} → {course.ovrAfter}</span>
        : <span>Cancelled week {course.endWeek} · {course.workedWeeks} weeks worked · {moneyExact(course.refundPaid)} refunded</span>}
    </div>)}
  </section>
}
