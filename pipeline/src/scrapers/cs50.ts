// CS50 scraper
import axios from 'axios';
import { parseBoundedHtml,elements,attribute,htmlText } from './fixedHtml.js';

export async function scrapeCS50() {
  try {
    const url = 'https://cs50.harvard.edu/';
    
    const { data } = await axios.get(url,{timeout:15000,maxContentLength:2*1024*1024,maxRedirects:0});
    const document=parseBoundedHtml(data);

    const resources = elements(document,'div','course').map(el=>({
      title: elements(el,'h2').map(htmlText).join(''),
      description: elements(el,'p').map(htmlText).join(''),
      url: attribute(el,'data-href'),
      source: 'CS50',
      difficulty: 'intermediate',
      category: 'Computer Science',
      tags: ['cs', 'harvard', 'fundamentals'],
    }));

    return resources;
  } catch (error) {
    console.error('Error reading CS50 resource feed.');
    void error;
    return [];
  }
}
