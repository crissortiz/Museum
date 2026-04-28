import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TypeOrmTestingConfig } from '../shared/testing-utils/typeorm-testing-config';
import { MuseumEntity } from './museum.entity';
import { MuseumService } from './museum.service';
import { faker } from '@faker-js/faker';

describe('MuseumService', () => {
  let service: MuseumService;
  let repository: Repository<MuseumEntity>;
  let museumsList: MuseumEntity[];

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [...TypeOrmTestingConfig()],
      providers: [MuseumService],
    }).compile();

    service = module.get<MuseumService>(MuseumService);
    repository = module.get<Repository<MuseumEntity>>(getRepositoryToken(MuseumEntity));
    await seedDatabase();
  });

  const seedDatabase = async () => {
    await repository.clear();
    museumsList = [];
    for (let i = 0; i < 15; i++) { // Creamos 15 para probar bien la paginación
      const museum: MuseumEntity = await repository.save({
        name: faker.company.name(),
        description: faker.lorem.sentence(),
        address: faker.location.secondaryAddress(),
        city: i < 5 ? 'Bogotá' : faker.location.city(), // 5 museos en Bogotá para el filtro
        image: faker.image.url(),
        foundedBefore: 1800 + (i * 10), // Años variados: 1800, 1810, 1820...
      });
      museumsList.push(museum);
    }
  };

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // --- PRUEBAS DE PAGINACIÓN Y FILTROS ---

  it('findAll debe devolver la estructura de metadatos y paginación por defecto', async () => {
    const response = await service.findAll();

    expect(response.data).not.toBeNull();
    expect(response.data).toHaveLength(10); // Límite por defecto
    expect(response.meta.totalItems).toEqual(15);
    expect(response.meta.currentPage).toEqual(1);
    expect(response.meta.totalPages).toEqual(2);
  });

  it('findAll debe filtrar correctamente por ciudad', async () => {
    const response = await service.findAll('Bogotá');
    // En el seed pusimos exactamente 5 con 'Bogotá'
    expect(response.meta.totalItems).toEqual(5);
    response.data.forEach(m => expect(m.city).toBe('Bogotá'));
  });

  it('findAll debe filtrar por año (foundedBefore)', async () => {
    // Buscamos museos fundados antes de 1825
    // En el seed: 1800, 1810, 1820 cumplen.
    const response = await service.findAll(undefined, undefined, 1825);
    expect(response.meta.totalItems).toBe(3);
  });

  it('findAll debe aplicar paginación manual (página 2)', async () => {
    const response = await service.findAll(undefined, undefined, undefined, 2, 5);

    expect(response.data).toHaveLength(5);
    expect(response.meta.currentPage).toEqual(2);
    expect(response.meta.itemsPerPage).toEqual(5);
  });

  // --- TUS PRUEBAS ORIGINALES (Ajustadas a la nueva respuesta de findAll) ---

  it('findOne should return a museum by id', async () => {
    const storedMuseum: MuseumEntity = museumsList[0];
    const museum: MuseumEntity = await service.findOne(storedMuseum.id);
    expect(museum).not.toBeNull();
    expect(museum.name).toEqual(storedMuseum.name);
  });

  it('create should return a new museum', async () => {
    const museum: MuseumEntity = {
      id: "",
      name: "Nuevo Museo",
      description: faker.lorem.sentence(),
      address: faker.location.secondaryAddress(),
      city: "Cali",
      image: faker.image.url(),
      foundedBefore: 2000,
      exhibitions: [],
      artworks: []
    }

    const newMuseum: MuseumEntity = await service.create(museum);
    expect(newMuseum).not.toBeNull();
    const storedMuseum = await repository.findOne({ where: { id: newMuseum.id } });
    expect(storedMuseum?.name).toEqual("Nuevo Museo");
  });

  it('delete should remove a museum', async () => {
    const museum: MuseumEntity = museumsList[0];
    await service.delete(museum.id);
    const deletedMuseum = await repository.findOne({ where: { id: museum.id } });
    expect(deletedMuseum).toBeNull();
  });
});