// Educational desk windows; not exchange hours or verified market availability.
export const sessionDeskWindows=[
  {name:"Sydney",zone:"Australia/Sydney",start:8,end:17},
  {name:"Tokyo",zone:"Asia/Tokyo",start:9,end:18},
  {name:"London",zone:"Europe/London",start:8,end:17},
  {name:"New York",zone:"America/New_York",start:8,end:17}
] as const;
export function sessionReference(instant:number){
  return sessionDeskWindows.map(desk=>{
    const parts=new Intl.DateTimeFormat("en-US",{timeZone:desk.zone,year:"numeric",month:"2-digit",day:"2-digit",weekday:"short",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date(instant));
    const part=(type:string)=>parts.find(p=>p.type===type)?.value??"";
    const minute=Number(part("hour"))*60+Number(part("minute"));
    const weekday=part("weekday");
    return {...desk,localDate:part("year")+"-"+part("month")+"-"+part("day"),localTime:part("hour")+":"+part("minute"),weekday,
      withinReference:!["Sat","Sun"].includes(weekday)&&minute>=desk.start*60&&minute<desk.end*60};
  });
}
