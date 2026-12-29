"use client";
import { motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { TypeAnimation } from 'react-type-animation';

import { lines } from '@/lib/wording.mjs'

const HeaderSection = ({ texts }) => {
    return (
    <section className="lg:py-16">
        <div className="grid grid-cols-1 sm:grid-cols-12">
            <motion.div 
            initial={{opacity:0,scale: 0.5}} 
            animate={{opacity:1, scale: 1}} 
            transition={{duration:0.5}} 
            className="col-span-8 place-self-center text-center sm:text-left justify-self-start"
            >
                <h1 className='text-white mb-4 text-4xl sm:text-5xl lg:text-8xl lg:leading-normal font-extrabold'>
                    <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-600">
                        {texts.greeting}
                    </span>
                    <br />
                    <TypeAnimation
                    sequence={lines(texts.roles).flatMap(role => [role, 1000])}
                     wrapper="span"
                     speed={50}
                    repeat={Infinity}
                    />
                </h1>
                <p className="text-[#ADB7BE] text-base sm:text-lg mb-6 lg:text-xl whitespace-pre-line">
                    {texts.intro}
                </p>
                <div>
                    <Link
                    href="/contact.vcf"
                    download="contact.vcf"
                    className="px-6 inline-block py-3 w-full sm:w-fit rounded-full mr-4 bg-gradient-to-br from-blue-500 via-purple-500 to-pink-500 hover:bg-slate-200 text-white"
                    >
                    {texts.contactButton}
                    </Link>
                    <a
                    href="/cv"
                    className="px-1 inline-block py-1 w-full sm:w-fit rounded-full bg-gradient-to-br from-blue-500 via-purple-500 to-pink-400 hover:bg-slate-800 text-white mt-3"
                    target="_blank"
                    rel="noopener noreferrer"
                    >
                     <span className="block bg-[#121212] hover:bg-slate-800 rounded-full px-5 py-2">
                     {texts.cvButton}
                     </span>   
                    </a>
                </div>      
            </motion.div>
            <motion.div 
                     initial={{opacity:0,scale: 0.5}} 
                     animate={{opacity:1, scale: 1}} 
                     transition={{duration:0.5}}  
                     className="col-span-4 place-self-center mt-4 lg:mt-0">
                    <div className="rounded-full bg-[#181818] w-[250px] h-[250px] lg:w-[400px] lg:h-[400px] relative">
                          <Image 
                           src="/images/damien-dagory.png"
                           alt="Dagory Damien, développeur web en Val-d'Oise et Vendée" 
                           className="absolute transform -translate-x-1/2 -translate-y-1/2 top-1/2 left-1/2"
                           width={500}
                           height={500}
                          />
                    </div>
            </motion.div>
        </div>   
    </section>
    );
};

export default HeaderSection;