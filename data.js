'use strict';
/* Foods and recipes. Edit this file to add your own.

   Food: key, [name, shape in the 3D fridge, colour, fridge days, freezer days, pantry days, date type]
   - Days are cautious starting points for a suggested date; the package always wins.
   - 0 means that place is not recommended.
   - Date type: 'use' = use-by (a safety date), 'best' = best before (a quality date). */
const FOODS = {
  milk:['Milk','carton','#f3f6fb',7,90,0,'best'], yoghurt:['Yoghurt','tub','#f7efe6',10,45,0,'best'], cream:['Cream','carton','#fbe9c6',5,60,0,'best'],
  butter:['Butter','box','#f5d35e',30,180,0,'best'], cheese:['Cheese','wedge','#f2b632',21,120,0,'best'], feta:['Feta','box','#eef0ea',7,60,0,'best'],
  eggs:['Eggs','eggs','#c9a98a',21,0,0,'best'], tofu:['Tofu','box','#efe6d0',4,90,0,'use'], hummus:['Hummus','tub','#d9b77c',4,60,0,'use'],
  chicken:['Chicken breast','tray','#f0a99a',1,180,0,'use'], mince:['Minced meat','tray','#c4473f',1,90,0,'use'], fish:['Fresh fish','tray','#f08a6c',1,90,0,'use'], ham:['Sliced ham','tray','#ee9aa6',4,45,0,'use'],
  leftovers:['Leftovers','lunchbox','#5b8fb0',3,75,0,'use'], cookedrice:['Cooked rice','lunchbox','#f0ead9',1,30,0,'use'], cookedpasta:['Cooked pasta','lunchbox','#efcf7a',3,45,0,'use'],
  spinach:['Spinach','leaf','#3c8b46',4,240,0,'best'], salad:['Salad','leaf','#8cc152',4,0,0,'best'], herbs:['Fresh herbs','leaf','#2f7d3a',6,150,0,'best'], broccoli:['Broccoli','leaf','#4f8f3a',4,300,0,'best'],
  carrots:['Carrots','long','#f07f22',21,300,0,'best'], cucumber:['Cucumber','long','#3f7d3c',6,0,3,'best'], courgette:['Courgette','long','#5a9242',5,90,0,'best'], leek:['Leek','long','#a9cf87',8,150,0,'best'],
  tomatoes:['Tomatoes','round','#e23b2a',6,90,5,'best'], pepper:['Pepper','round','#f2a01c',7,180,3,'best'], mushrooms:['Mushrooms','tray','#d9c4a8',5,240,0,'best'], avocado:['Avocado','round','#4b5d2a',3,90,3,'best'],
  apples:['Apples','round','#c93636',28,240,10,'best'], bananas:['Bananas','long','#f6d23a',5,75,4,'best'], berries:['Berries','tray','#a8274c',3,240,0,'best'], lemons:['Lemons','round','#f5d72e',21,120,7,'best'],
  potatoes:['Potatoes','round','#b98d57',0,0,30,'best'], onions:['Onions','round','#c98a4b',10,150,30,'best'], garlic:['Garlic','round','#efe9df',0,0,60,'best'],
  bread:['Bread','loaf','#b9793c',0,90,4,'best'], pasta:['Pasta','box','#e8b84a',0,0,365,'best'], rice:['Rice','box','#f1ede2',0,0,365,'best'], flour:['Flour','box','#dfe3e6',0,0,240,'best'], oats:['Oats','box','#cf9b5c',0,0,240,'best'],
  beans:['Tinned beans','can','#8b2f24',0,0,540,'best'], chopped:['Tinned tomatoes','can','#d5402f',0,0,540,'best'], stock:['Stock','jar','#a0672d',4,120,365,'best'], jam:['Jam','jar','#8f1d3a',30,0,180,'best'],
  juice:['Orange juice','bottle','#f79a1f',6,0,180,'best'], peas:['Frozen peas','bag','#5fae3f',0,240,0,'best'], icecream:['Ice cream','tub','#f3c6d0',0,60,0,'best']
};
const ALIAS = {yogurt:'yoghurt', egg:'eggs', 'ground beef':'mince', 'minced beef':'mince', hackfleisch:'mince', salmon:'fish', cod:'fish', tuna:'fish', lettuce:'salad', rocket:'salad', basil:'herbs', parsley:'herbs', coriander:'herbs',
  carrot:'carrots', tomato:'tomatoes', zucchini:'courgette', mushroom:'mushrooms', apple:'apples', banana:'bananas', strawberries:'berries', blueberries:'berries', raspberries:'berries', lemon:'lemons', potato:'potatoes', onion:'onions',
  spaghetti:'pasta', penne:'pasta', toast:'bread', rolls:'bread', cheddar:'cheese', gouda:'cheese', parmesan:'cheese', chickpeas:'beans', 'chopped tomatoes':'chopped', chicken:'chicken', soup:'leftovers', peppers:'pepper'};
const PLACES = {fridge:['Fridge', 3], freezer:['Freezer', 4], pantry:['Pantry', 5]};   // name, column of the days above
const CURRENCIES = ['EUR','USD','GBP','CHF','INR','PKR','BDT','AUD','CAD','SEK','PLN','TRY','AED'];

/* Recipe: name, minutes, servings, food keys it uses, cupboard basics, steps */
const RECIPES = [
  ['Spinach and feta omelette',12,2,['eggs','spinach','feta'],'Butter or oil, pepper',['Wilt the spinach in a hot pan, then squeeze out the water.','Beat the eggs with pepper and pour them over the spinach.','Crumble the feta on top, cook until the egg is set, then fold.']],
  ['Clear-the-drawer frittata',25,4,['eggs','pepper','mushrooms','cheese'],'Oil, salt',['Slice the vegetables and fry them until soft and lightly browned.','Beat the eggs with salt, stir in half the cheese and pour into the pan.','Top with the rest of the cheese and bake at 190 °C until set all the way through, about 12 minutes.']],
  ['Tomato and pepper pasta',20,2,['pasta','tomatoes','pepper','cheese'],'Oil, garlic, salt',['Boil the pasta. Save a cup of the water.','Fry the sliced pepper, add chopped tomatoes and cook down for 8 minutes.','Toss with the pasta and a splash of its water. Finish with cheese.']],
  ['One-pan chicken and broccoli',30,3,['chicken','broccoli','lemons'],'Oil, garlic, salt',['Cut the chicken and broccoli into even pieces and toss in oil, garlic and salt.','Roast at 210 °C for about 20 minutes. The chicken is done at 75 °C inside, with no pink left.','Squeeze the lemon over the pan before serving.']],
  ['Mushroom fried rice',15,2,['cookedrice','eggs','mushrooms','carrots'],'Oil, soy sauce',['Use rice that was chilled quickly and is no more than a day old.','Fry finely cut carrots and mushrooms on high heat, push aside and scramble the eggs.','Add the rice and fry until steaming hot throughout. Season with soy sauce.']],
  ['Quick bolognese',35,4,['mince','chopped','carrots','onions','pasta'],'Oil, salt, dried herbs',['Fry the diced onion and carrots until soft.','Add the mince and brown it completely, with no pink left.','Add the tinned tomatoes, simmer for 20 minutes and serve over pasta.']],
  ['Potato and leek soup',30,4,['potatoes','leek','stock','cream'],'Butter, salt, pepper',['Soften the sliced leek in butter.','Add diced potatoes and stock, then simmer until tender, about 18 minutes.','Blend, stir in the cream and season.']],
  ['Banana pancakes',15,2,['bananas','eggs','oats'],'Butter, pinch of salt',['Mash the bananas, then mix in the eggs and oats. Rest for 5 minutes.','Fry small pancakes in butter over medium heat, 2 minutes a side.','Very ripe bananas work best here.']],
  ['Berry yoghurt pots',5,2,['berries','yoghurt','oats'],'Honey',['Toast the oats in a dry pan until they smell nutty.','Crush half the berries with a little honey.','Layer yoghurt, berries and oats in glasses.']],
  ['Baked salmon-style fish with cucumber',20,2,['fish','cucumber','lemons','herbs'],'Oil, salt',['Season the fish and bake at 200 °C until it flakes easily, about 12 minutes.','Slice the cucumber thinly and dress with lemon, salt and chopped herbs.','Serve the fish on the cucumber.']],
  ['Bean and tomato toast',10,2,['bread','beans','tomatoes','herbs'],'Oil, garlic, salt',['Warm the drained beans with chopped tomatoes, garlic and oil.','Toast the bread. Slightly stale bread is ideal, mouldy bread is not.','Pile the beans on top and finish with herbs.']],
  ['Savoury bread pudding',40,4,['bread','eggs','milk','cheese'],'Butter, salt, pepper',['Cut the bread into cubes and place in a buttered dish.','Whisk eggs with milk, pour over and soak for 10 minutes. Scatter the cheese on top.','Bake at 180 °C until golden and set in the middle, about 25 minutes.']],
  ['Pea and courgette pasta',20,2,['pasta','peas','courgette','lemons','cheese'],'Oil, salt',['Boil the pasta and add the peas for the last 3 minutes.','Fry sliced courgette until golden.','Toss together with lemon juice, cheese and a splash of pasta water.']],
  ['Tofu and vegetable stir-fry',18,2,['tofu','pepper','broccoli','rice'],'Oil, soy sauce, ginger',['Cook the rice. Press and cube the tofu.','Fry the tofu until crisp, then take it out.','Fry the vegetables on high heat, return the tofu and season.']]
].map(([name, min, serves, needs, basics, steps], id) => ({id:String(id), name:name.replace('salmon-style ', ''), min, serves, needs, basics, steps}));
