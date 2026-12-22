import type { ChartReport } from "@/lib/chart-report";

function printable(value: string): string {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[\u2010-\u2015]/g,"-").replace(/\u2019/g,"'").replace(/[^\x20-\x7e\n]/g,"?");
}
function linesOf(value:string,width=82):string[]{
  return printable(value).split("\n").flatMap(line=>{
    const lines:string[]=[];
    let current="";
    for(const word of line.split(/\s+/)){
      if(!word)continue;
      if(current && current.length+1+word.length>width){lines.push(current);current="";}
      let rest=word;
      while(rest.length>width){lines.push(rest.slice(0,width));rest=rest.slice(width);}
      if(rest)current+=(current?" ":"")+rest;
    }
    if(current||!lines.length)lines.push(current);
    return lines;
  });
}
function literal(value:string):string{return value.replace(/\\/g,"\\\\").replace(/\(/g,"\\(").replace(/\)/g,"\\)");}

export function buildChartReportPdf(report:ChartReport):string{
  const content=[
    "AFF University | Educational chart evidence report",
    "File: "+report.file_name,
    "Platform: "+report.platform,
    "Created: "+report.created_at,
    "Overall grade: Not assessed",
    "Risk rating: Not assessed",
    report.dr_moricette_review_mode?"Instructor review requested; completion not verified.":"Instructor review not requested.",
    "Student evidence is unverified. No automated visual analysis.",
    "",
    report.analysis_status==="legacy_unverified"?"Historical report: template findings and grades withheld.":report.summary,
    "",
    ...(report.student_notes?["Student notes (unverified): "+report.student_notes,""]:[]),
    ...report.sections.flatMap(section=>[
      section.title,
      "Checklist: "+section.finding,
      "Exercise: "+section.action,
      ...((section.evidence??[]).flatMap(item=>[
        "Student point "+(item.pointNumber??"?")+" (unverified): "+(item.location.kind==="image"?"image "+(item.location.x/100).toFixed(2)+"% x, "+(item.location.y/100).toFixed(2)+"% y":"PDF page "+item.location.page),
        "Observation: "+item.observation,
        "Interpretation: "+item.interpretation,
        "Counter-evidence: "+item.counterEvidence,
        ""
      ])),
      ""
    ])
  ].flatMap(value=>linesOf(value));
  const pages:string[][]=[];
  for(let i=0;i<content.length;i+=44)pages.push(content.slice(i,i+44));
  const objects:string[]=[
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count "+pages.length+" /Kids ["+pages.map((_,i)=>(4+i*2)+" 0 R").join(" ")+"] >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>"
  ];
  pages.forEach((page,i)=>{
    const stream="BT\n/F1 10 Tf\n15 TL\n48 744 Td\n"+page.map(value=>"("+literal(value)+") Tj\nT*\n").join("")+"ET\nBT\n/F1 10 Tf\n48 36 Td\n(Page "+(i+1)+" of "+pages.length+") Tj\nET\n";
    objects.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents "+(5+i*2)+" 0 R >>");
    objects.push("<< /Length "+stream.length+" >>\nstream\n"+stream+"endstream");
  });
  let pdf="%PDF-1.4\n";
  const offsets=[0];
  objects.forEach((object,i)=>{offsets.push(pdf.length);pdf+=(i+1)+" 0 obj\n"+object+"\nendobj\n";});
  const xref=pdf.length;
  pdf+="xref\n0 "+offsets.length+"\n0000000000 65535 f \n"+offsets.slice(1).map(offset=>String(offset).padStart(10,"0")+" 00000 n \n").join("");
  return pdf+"trailer\n<< /Size "+offsets.length+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF\n";
}
