// Home route — story-first narrative (website-v2-story tasks 2.1–2.2;
// DW-001/DW-021/DW-023): centred hero (Hero component), then the eight
// chapters in spec order — problem, why, idea, see it work, students,
// professionals, trust, start. Each chapter is its own component under
// src/components/ so parallel foundation work (R-J05b) never collides
// here; this file only composes them in order.
import { Hero } from '../components/Hero.tsx';
import { Idea } from '../components/chapters/Idea.tsx';
import { Problem } from '../components/chapters/Problem.tsx';
import { Professionals } from '../components/chapters/Professionals.tsx';
import { SeeItWork } from '../components/chapters/SeeItWork.tsx';
import { Start } from '../components/chapters/Start.tsx';
import { Students } from '../components/chapters/Students.tsx';
import { Trust } from '../components/chapters/Trust.tsx';
import { Why } from '../components/chapters/Why.tsx';

export function Home() {
  return (
    <>
      <Hero />
      <Problem />
      <Why />
      <Idea />
      <SeeItWork />
      <Students />
      <Professionals />
      <Trust />
      <Start />
    </>
  );
}
