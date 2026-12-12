// Exercise the real summary interaction, not programmatic mutation of open state.
async function reveal(details){if(!await details.evaluate(el=>el.open))await details.locator(':scope > summary').click();}
module.exports={reveal};
