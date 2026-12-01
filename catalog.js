const cake = (size, slices) => `Bolo redondo de ${size} cm (${slices} fatias)`;
const base = 'Massa amanteigada de baunilha. Topo em papel fotográfico de brinde. Brilhos e glitter sob consulta.';
export const catalog = [
  ...[[15,'14 a 16',90],[18,'18 a 20',110],[20,'25 a 30',140],[25,'38 a 40',180],[30,'56 a 60',230]]
    .map(([size,slices,price]) => ['Bolos',cake(size,slices),base+' Massas de churros, chocolate e Red Velvet sob consulta.',price]),
  ...[[1,15,'14 a 16',20,0,100],[2,15,'14 a 16',20,6,130],[3,18,'18 a 20',40,10,190],[4,20,'25 a 30',50,12,240],[5,25,'38 a 40',100,12,340]]
    .map(([number,size,slices,sweets,cupcakes,price]) => ['Kits',`Kit ${number}`,[cake(size,slices),`${sweets} docinhos`,cupcakes && `${cupcakes} cupcakes`].filter(Boolean).join(' • ')+'. '+base,price]),
  ['Doces','100 docinhos tradicionais','',110],
  ['Doces','100 docinhos de Ninho com Nutella','',160],
  ['Doces','Cupcake com topo','Unidade recheada e decorada com chantilly.',5],
  ['Salgados','Torta salgada (20 a 25 fatias)','',100],
  ['Salgados','Torta salgada (30 a 36 fatias)','',140]
];
export const fillings = ['Chocolate','Coco','Amendoim','Doce de leite','Doce de leite com coco','Brigadeiro branco','Limão',
  'Doce de leite com ameixa (com acréscimo)','Ninho (com acréscimo)','Nozes (com acréscimo)','Nutella','Frutas (com acréscimo)'];
