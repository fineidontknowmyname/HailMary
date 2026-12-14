// Striver scraper
import axios from 'axios';
import { parseBoundedHtml,elements,attribute,htmlText } from './fixedHtml.js';

export async function scrapeStriver() {
  try {
    const url = 'https://www.striver.in/';
    
    const { data } = await axios.get(url,{timeout:15000,maxContentLength:2*1024*1024,maxRedirects:0});
    const document=parseBoundedHtml(data);

    const resources = elements(document,'a','course-link').map(el=>({
      title: elements(el,undefined,'title').map(htmlText).join(''),
      description: elements(el,undefined,'description').map(htmlText).join(''),
      url: attribute(el,'href'),
      source: 'Striver',
      difficulty: 'intermediate',
      category: 'DSA',
      tags: ['algorithms', 'data-structures'],
    }));

    return resources;
  } catch (error) {
    console.error('Error reading Striver resource feed.');
    void error;
    return [];
  }
}
