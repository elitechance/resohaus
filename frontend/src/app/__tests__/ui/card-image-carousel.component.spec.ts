import { ComponentRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CardImageCarouselComponent, CarouselImage } from '@resohaus/ui';

const THREE: CarouselImage[] = [
  { url: '/a.jpg', altText: 'A' },
  { url: '/b.jpg', altText: 'B' },
  { url: '/c.jpg', altText: 'C' },
];
const ONE: CarouselImage[] = [{ url: '/a.jpg', altText: 'A' }];

function mount(images: CarouselImage[]) {
  const fixture = TestBed.createComponent(CardImageCarouselComponent);
  const ref = fixture.componentRef as ComponentRef<CardImageCarouselComponent>;
  ref.setInput('images', images);
  fixture.detectChanges();
  return { fixture, c: fixture.componentInstance };
}

describe('CardImageCarouselComponent', () => {
  it('starts at index 0', () => {
    const { c } = mount(THREE);
    expect(c.index()).toBe(0);
    expect(c.current().url).toBe('/a.jpg');
  });

  it('next() advances and clamps at the last image', () => {
    const { c } = mount(THREE);
    c.next(); c.next();
    expect(c.index()).toBe(2);
    c.next(); // no-op
    expect(c.index()).toBe(2);
  });

  it('prev() goes back and clamps at 0', () => {
    const { c } = mount(THREE);
    c.next();
    c.prev();
    expect(c.index()).toBe(0);
    c.prev(); // no-op
    expect(c.index()).toBe(0);
  });

  it('goTo() jumps to a valid index, ignores invalid', () => {
    const { c } = mount(THREE);
    c.goTo(2);
    expect(c.index()).toBe(2);
    c.goTo(-1);
    expect(c.index()).toBe(2);
    c.goTo(99);
    expect(c.index()).toBe(2);
  });

  it('hides arrow + dots when only one image', () => {
    const { fixture } = mount(ONE);
    expect(fixture.nativeElement.querySelector('.arrow')).toBeNull();
    expect(fixture.nativeElement.querySelector('.dots')).toBeNull();
  });

  it('shows N dots when N > 1 images, marks first as active', () => {
    const { fixture } = mount(THREE);
    const dots = fixture.nativeElement.querySelectorAll('.dot');
    expect(dots.length).toBe(3);
    expect((dots[0] as HTMLElement).classList.contains('active')).toBeTrue();
    expect((dots[1] as HTMLElement).classList.contains('active')).toBeFalse();
  });

  it('renders only the next arrow at index 0', () => {
    const { fixture } = mount(THREE);
    expect(fixture.nativeElement.querySelector('.arrow.prev')).toBeNull();
    expect(fixture.nativeElement.querySelector('.arrow.next')).not.toBeNull();
  });

  it('renders only the prev arrow at the last index', () => {
    const { fixture, c } = mount(THREE);
    c.goTo(2);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.arrow.prev')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.arrow.next')).toBeNull();
  });

  it('arrow click stops propagation', () => {
    const { fixture, c } = mount(THREE);
    const next = fixture.nativeElement.querySelector('.arrow.next') as HTMLElement;
    let bubbled = false;
    fixture.nativeElement.addEventListener('click', () => { bubbled = true; });
    next.click();
    expect(c.index()).toBe(1);
    expect(bubbled).toBeFalse();
  });

  it('handles empty image list without rendering carousel', () => {
    const { fixture } = mount([]);
    expect(fixture.nativeElement.querySelector('.carousel')).toBeNull();
    expect(fixture.nativeElement.querySelector('.empty')).not.toBeNull();
  });
});
