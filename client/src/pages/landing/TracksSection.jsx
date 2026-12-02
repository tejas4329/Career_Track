import React from 'react';
import { Code2, BarChart3, Server, Terminal } from 'lucide-react';

const TRACKS = [
  {
    name: 'MERN Developer',
    focus: 'Core 75 DSA · React · Node.js · MongoDB · REST',
    icon: Code2,
  },
  {
    name: 'Data Analyst',
    focus: 'SQL 30 · Statistics · Excel · Python-pandas · Metrics',
    icon: BarChart3,
  },
  {
    name: 'Java Backend',
    focus: 'Core DSA · Spring Boot · SQL · System Design',
    icon: Server,
  },
  {
    name: 'Python Developer',
    focus: 'Algorithms · FastAPI/Django · PostgreSQL · Testing',
    icon: Terminal,
  },
];

const TracksSection = () => {
  return (
    <section
      id="tracks"
      aria-labelledby="tracks-heading"
      className="py-16 sm:py-20 border-t border-slate-200/70 dark:border-slate-800/80"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="max-w-2xl space-y-2">
          <span className="text-xs font-bold uppercase tracking-wider text-[#4b3fd1] dark:text-[#a29bfe]">
            Domain tracks
          </span>
          <h2
            id="tracks-heading"
            className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white"
          >
            Role-aligned sheets, skills, and question banks
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
            Switch tracks anytime without losing your saved history.
          </p>
        </div>

        <div className="flex flex-wrap gap-3.5">
          {TRACKS.map((track) => {
            const Icon = track.icon;
            return (
              <div
                key={track.name}
                className="inline-flex items-center gap-3 px-4 py-3 rounded-2xl bg-white dark:bg-[#131B2E] border border-slate-200 dark:border-slate-800 shadow-xs"
              >
                <span className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-[#6c5ce7]/15 text-[#4b3fd1] dark:text-[#a29bfe] flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">{track.name}</p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{track.focus}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default TracksSection;

