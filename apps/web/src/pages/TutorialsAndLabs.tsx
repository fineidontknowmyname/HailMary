import { Link } from 'react-router-dom';
import { CourseCard } from '../components/CourseCard';
import './LearningStudio.css';

const TUTORIALS = [
  {title:'Git & GitHub',desc:'Manage branches, commits and safely recover changes.',href:'/tutorials/git-guide.html'},
  {title:'Docker',desc:'Build and run containers with volumes and networking.',href:'/tutorials/docker-guide.html'},
  {title:'MongoDB',desc:'Practise aggregation, indexing and query analysis.',href:'/tutorials/mongodb-guide.html'},
  {title:'Postman',desc:'Test APIs, environment variables and authentication.',href:'/tutorials/pstman.html'},
];

export default function TutorialsAndLabs() {
  return <div className="learning-studio learning-planner">
    <header className="learning-page-header"><div className="course-section-title"><h1>Tutorials & Labs</h1><Link className="course-top-link" to="/contribute">Contribute a resource →</Link></div><p>Learn developer tools through hands-on guides and practice.</p><nav className="learning-actions" aria-label="Practice navigation"><Link to="/learn/connections">Developer labs</Link><Link to="/learn">Courses</Link></nav></header>
    <section aria-label="Developer guides"><h2>Explore guides</h2><div className="course-discovery-grid">
      {TUTORIALS.map(tutorial=><CourseCard key={tutorial.title} title={tutorial.title} description={tutorial.desc} status="Tutorial" actions={<a className="course-card-primary" href={tutorial.href}>Open guide →</a>}/>)}
    </div></section>
  </div>;
}