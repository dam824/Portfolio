"use client"
import React, {useState, useRef} from 'react';
import ProjectCard from './ProjectCard';
import ProjectTag from './ProjectTag';
import { motion, useInView } from "framer-motion";


const projectsData = [
    {
        id: 1,
        image:"/images/projects/quick-parking.png",
        tag: ['Tous mes projets', 'Web'],
        gitUrl: "/",
        previewUrl: "https://quick-parking.fr/"
    },
    {
        id: 2,
        image:"/images/projects/novagroupe.png",
        tag: ['Tous mes projets', 'Web'],
        gitUrl: "/",
        previewUrl: "https://novagroupe.eu/"
    },
    {
        id: 3,
        image:"/images/projects/smr.png",
        tag: ['Tous mes projets', 'Web'],
        gitUrl: "/",
        previewUrl: "https://smr-marseille.fr/"
    },
    {
        id: 4,
        image:"/images/projects/so-delicious.png",
        tag: ['Tous mes projets', 'E-commerce'],
        gitUrl: "https://gitlab.com/dam824/sodelicious",
        previewUrl: "/"
    },
    {
        id: 5,
        image:"/images/projects/pangolin.png",
        tag: ['Tous mes projets', 'API'],
        gitUrl: "https://github.com/dam824/friend-network",
        previewUrl: "/"
    },
    {
        id: 6,
        image:"/images/projects/kconcept.png",
        tag: ['Tous mes projets', 'Site Vitrine'],
        gitUrl: "/",
        previewUrl: "https://kconceptcoiffure.fr/"
    },
    {
        id: 7,
        image:"/images/projects/europbots.png",
        tag: ['Tous mes projets', 'Site Vitrine'],
        gitUrl: "/",
        previewUrl: "https://europbots.com/"
    },
    {
        id: 8,
        image:"/images/projects/azul.png",
        tag: ['Tous mes projets', 'Site Vitrine'],
        gitUrl: "/",
        previewUrl: "https://redcatstudio.fr/Azul"
    },
    {
        id: 9,
        image:"/images/projects/harmonia.png",
        tag: ['Tous mes projets', 'Site Vitrine'],
        gitUrl: "/",
        previewUrl: "https://harmonia-transports.fr/"
    },
    {
        id: 10,
        image:"/images/projects/prometal.png",
        tag: ['Tous mes projets', 'Site Vitrine'],
        gitUrl: "/",
        previewUrl: "https://prometal-13.fr/"
    },
    {
        id: 11,
        image:"/images/projects/nanterre-dom.png",
        tag: ['Tous mes projets', 'Sass'],
        gitUrl: "https://github.com/dam824/nanterre-dom-tool",
        previewUrl: "https://prometal-13.fr/"
    }
   
]

const ProjectsSection = ({ texts }) => {
    
    const [tag, setTag] = useState ("Tous mes projets");
    const ref = useRef(null);
    const isInView = useInView(ref, {once: true});

    const handleTagChange = (newTag) => {
        setTag(newTag);
    };
    //affichage projets selectionnes
    const filteredProjects = projectsData.filter((project) => 
        project.tag.includes(tag)
    );

    const cardVariants = {
        initial : { y: 50, opacity:0},
        animate:  { y: 0,  opacity:1},   
    }

  return (
   <section id="projects">
    <h2 className='text-center text-4xl font-bold text-white mt-4mb-8 md:mb-12'>
        {texts.projectsTitle}
    </h2>
    <div className='text-white flex flex-row flex-wrap md:flex-nowrap justify-center items-center gap-2 py-6'>
      <ProjectTag 
      onClick={handleTagChange} name="Tous mes projets" 
      isSelected={tag === "Tous mes projets"}  
      />
       <ProjectTag 
      onClick={handleTagChange} name="E-commerce" 
      isSelected={tag === "E-commerce"}  
      />
       <ProjectTag 
      onClick={handleTagChange} name="API" 
      isSelected={tag === "API"}  
      />
       <ProjectTag 
      onClick={handleTagChange} name="Site Vitrine" 
      isSelected={tag === "Site Vitrine"}  
      />
       <ProjectTag 
      onClick={handleTagChange} name="Sass" 
      isSelected={tag === "Sass"}  
      />
       
    </div>
    <ul  ref={ref} className='grid md:grid-cols-3 gap-8 md:gap-12'>
        {filteredProjects.map((project, index) => (
          <motion.li
          key={index}
          variants={cardVariants}
          initial="initial"
          animate={isInView ? "animate" : "initial"}
          transition={{ duration: 0.3, delay: index * 0.4 }}
          
        >
          <ProjectCard
            key={project.id}
            title={texts[`project${project.id}Title`]}
            description={texts[`project${project.id}Description`]}
            imgUrl={project.image}
            gitUrl={project.gitUrl}
            previewUrl={project.previewUrl}
          />
        </motion.li>
        ))}
    </ul>
   </section>
  );
}

export default ProjectsSection